label start:
    jump prologue

label observatory_hub:
    scene bg_observatory
    show astra neutral at left
    show marcus thinking at right
    play music "audio/night_ambience.ogg"

    a "The telescope dome is locked, and the star chart is missing a lens."
    m "We only have until midnight before the comet passes. Where should we look?"

    menu:
        "Search the dusty archive desk":
            $ trust += 1
            $ has_star_key = True
            jump archive_search

        "Inspect the locked brass telescope":
            jump telescope_check
