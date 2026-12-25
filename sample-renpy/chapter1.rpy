label prologue:
    scene bg_courtyard with fade
    show astra happy at center
    play sound "audio/chime.wav"

    "Midnight settles over the hills above the old observatory."
    a "You made it, [observer_name]! Marcus is already inside waiting for us."
    hide astra
    jump observatory_hub

label archive_search:
    scene bg_archive with slideleft
    show astra happy at center
    play sound "audio/unlock.wav"

    a "Look under this ledger—a brass star key! That brings your trust score to [trust]."
    jump telescope_check

label telescope_check:
    scene bg_observatory with dissolve
    show marcus thinking at center

    if has_star_key == True:
        $ trust += 2
        m "You found the star key! Turning the mechanism now..." with flash
        stop music
        play music "audio/comet_theme.ogg"
        # cg
        scene cg_silver_comet with dissolve
        "The dome slides open, revealing the silver comet blazing across the sky! (Final Trust: [trust])"
        # ending: Ending 1: The Silver Comet | You unlocked the dome and captured the comet CG in your gallery!
        return
    else:
        m "Careful! The iron gears jammed when you forced the lever without the star key!" with hpunch
        stop music
        "The comet passes unseen behind the closed iron shutters. (Final Trust: [trust])"
        # ending: Ending 2: Closed Shutters | Search the archive desk next time to find the Star Key.
        return
