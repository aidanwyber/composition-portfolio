# Todo

(the following todo has implications on the structure of the project pages, keep in mind to keep the design minimal dont change where not needed)

- [ ] I want to use this folder to automatically "G:\My Drive\2 Areas\Sheet Music\MuseScore\Build to aidanwyber.xyz"
    - [ ] create metadata files in that folder that are copied and verified. YAML code with:
        - per project:
            - project name
            - project credentials
            - instrumentation
            - description
            - links
            - file names per project (can be multiple)
            - chosen file to be converted to a thumbnail
              (display the recordings from the files)
        - per score file name
            - title
            - composer
            - part type: all parts, or part?
                - instrument?
            - number of pages
            - recording file name
    - [ ] create an npm script specifically for this purpose and include in build
