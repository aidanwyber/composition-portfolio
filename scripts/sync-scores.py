"""Verify MuseScore export metadata and import the score catalogue."""

import filecmp
import json
from pathlib import Path
import re
import shutil
import sys
from tempfile import NamedTemporaryFile
from urllib.parse import urlsplit

try:
    import pymupdf
    import yaml
except ImportError as error:
    sys.exit(f"{error}. Install the score import dependencies with: python -m pip install PyYAML PyMuPDF Pillow")


class MetadataLoader(yaml.SafeLoader):
    def construct_mapping(self, node, deep=False):
        mapping = super().construct_mapping(node, deep=deep)
        if len(mapping) != len(node.value):
            raise ValueError("duplicate YAML mapping keys")
        return mapping


def fields(value, required, optional=()):
    if not isinstance(value, dict):
        raise ValueError("expected a mapping")
    missing = set(required) - value.keys()
    unexpected = value.keys() - set(required) - set(optional)
    if missing or unexpected:
        raise ValueError(f"missing fields {sorted(missing)}; unexpected fields {sorted(map(str, unexpected))}")
    return value


def text(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("expected non-empty text")
    return value.strip()


def localized(value):
    if isinstance(value, str):
        return {lang: text(value) for lang in ("en", "nl")}
    return {lang: text(content) for lang, content in fields(value, ("en", "nl")).items()}


def entries(value, field, minimum=0):
    if not isinstance(value, list) or len(value) < minimum:
        raise ValueError(f"{field} must be a list with at least {minimum} entries")
    return value


def file_in(source, name, extensions):
    name = text(name)
    if re.search(r'[<>:"/\\|?*#%\x00-\x1f]', name) or Path(name).suffix.lower() not in extensions:
        raise ValueError(f"invalid export filename: {name}")
    path = source / name
    if path.resolve().parent != source or not path.is_file():
        raise ValueError(f"export file missing from the source folder: {name}")
    return path


def score_from(source, entry, assets):
    item = fields(entry, ("file", "title", "composer", "part", "pages"), ("instrument", "recording"))
    pdf = file_in(source, item["file"], {".pdf"})
    with pymupdf.open(pdf) as document:
        if not document.is_pdf or document.needs_pass or not document.page_count:
            raise ValueError(f"{pdf.name} must be a readable PDF with at least one page")
        if type(item["pages"]) is not int or item["pages"] != document.page_count:
            raise ValueError(f"{pdf.name} has {document.page_count} pages, metadata says {item['pages']}")
    part = item["part"]
    if part not in ("all", "part") or (part == "part" and not item.get("instrument")):
        raise ValueError(f"{pdf.name} must say part: all or part: part, with an instrument for a part")
    assets[pdf.name] = pdf
    score = dict(file=pdf.name, title=localized(item["title"]), composer=text(item["composer"]), part=part, pages=item["pages"])
    if item.get("instrument") is not None:
        score["instrument"] = localized(item["instrument"])
    if item.get("recording") is not None:
        audio = file_in(source, item["recording"], {".mp3", ".wav", ".ogg", ".m4a", ".flac"})
        if not audio.stat().st_size:
            raise ValueError(f"{audio.name} is empty")
        assets[audio.name] = audio
        score["recording"] = audio.name
    return score


def project_from(source, slug, raw, assets):
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        raise ValueError("use a lowercase URL slug as the YAML filename")
    item = fields(yaml.load(raw, Loader=MetadataLoader),
                  ("title", "credits", "instrumentation", "description", "links", "thumbnail", "scores"),
                  ("kind", "year", "order"))
    kind = item.get("kind", "independent")
    if kind not in ("independent", "commissioned"):
        raise ValueError("kind must be independent or commissioned")
    project = dict(slug=slug, kind=kind, **{key: localized(item[key]) for key in ("title", "instrumentation", "description")})
    if "order" in item:
        if type(item["order"]) is not int or item["order"] < 0:
            raise ValueError("order must be a non-negative integer")
        project["order"] = item["order"]
    if "year" in item:
        if type(item["year"]) is not int or not 1000 <= item["year"] <= 9999:
            raise ValueError("year must be a four-digit integer")
        project["year"] = item["year"]
    project["credits"] = []
    for credit in entries(item["credits"], "credits", 1):
        fields(credit, ("name", "role"))
        project["credits"].append(dict(name=text(credit["name"]), role=localized(credit["role"])))
    project["links"] = []
    for link in entries(item["links"], "links"):
        fields(link, ("name", "url"))
        url = text(link["url"])
        parsed = urlsplit(url)
        if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password:
            raise ValueError(f"invalid website link: {url}")
        project["links"].append(dict(name=localized(link["name"]), url=url))
    scores = [score_from(source, score, assets) for score in entries(item["scores"], "scores", 1)]
    files = {score["file"] for score in scores}
    if len(files) != len(scores) or item["thumbnail"] not in files:
        raise ValueError("score filenames must be distinct and thumbnail must name a listed PDF")
    project["scores"] = scores
    pdf = assets[item["thumbnail"]]
    image = pdf.with_suffix(".webp").name
    with pymupdf.open(pdf) as document:
        assets[image] = document[0].get_pixmap().pil_tobytes(format="WEBP", lossless=True)
    project["image"] = image
    return project


def write_changed(destination, contents):
    if destination.is_file():
        if isinstance(contents, Path) and filecmp.cmp(contents, destination, shallow=False):
            return
        if isinstance(contents, bytes) and destination.read_bytes() == contents:
            return
    destination.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=destination.parent, delete=False) as handle:
        staged = Path(handle.name)
    try:
        if isinstance(contents, Path):
            shutil.copyfile(contents, staged)
        else:
            staged.write_bytes(contents)
        staged.replace(destination)
    finally:
        staged.unlink(missing_ok=True)


def sync(source, repo):
    metadata_files = sorted(source.glob("*.yaml"), key=lambda path: path.name)
    if not metadata_files:
        raise ValueError(f"no project .yaml files in {source}")
    projects, assets, metadata = [], {}, {}
    for path in metadata_files:
        try:
            metadata[path.name] = path.read_bytes()
            projects.append(project_from(source, path.stem, metadata[path.name], assets))
        except (OSError, ValueError, TypeError, RuntimeError, yaml.YAMLError) as error:
            raise ValueError(f"{path.name}: {error}") from error
    projects.sort(key=lambda project: (project.get("order", float("inf")), project["slug"]))

    data = repo / "src/data"
    manifest = data / "score-projects.json"
    old_slugs = {project["slug"] for project in json.loads(manifest.read_text(encoding="utf-8"))} if manifest.exists() else set()
    for name, contents in assets.items():
        write_changed(repo / "public/assets/scores" / name, contents)
    for name, contents in metadata.items():
        write_changed(data / "score-metadata" / name, contents)
    write_changed(manifest, (json.dumps(projects, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    for slug in old_slugs - {project["slug"] for project in projects}:
        if re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            (data / "score-metadata" / f"{slug}.yaml").unlink(missing_ok=True)
    print(f"Synced {len(projects)} MuseScore projects and verified {sum(len(project['scores']) for project in projects)} PDFs.")


if __name__ == "__main__":
    try:
        sync(Path(sys.argv[1]).resolve(strict=True), Path(__file__).resolve().parent.parent)
    except (OSError, ValueError) as error:
        sys.exit(f"Score import failed: {error}")
