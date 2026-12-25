label start:
    jump prologue

label observatory_hub:
    scene bg_observatory with dissolve
    show astra neutral at left
    show marcus thinking at right
    play music "audio/night_ambience.ogg"

    a "Welcome to the dome, [observer_name]. The telescope is locked and the star chart is missing a lens."
    m "We only have until midnight before the comet passes. Where should we look?"

    menu:
        "Search the dusty archive desk":
            $ trust += 1
            $ has_star_key = True
            jump archive_search

        "Try forcing the rusted telescope lever":
            jump telescope_check
