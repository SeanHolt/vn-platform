label prologue:
    scene bg_courtyard
    show astra happy at center
    play sound "audio/chime.wav"

    "Midnight settles over the hills above the old observatory."
    a "You made it! Marcus is already inside waiting for us."
    hide astra
    jump observatory_hub

label archive_search:
    scene bg_archive
    show astra happy at center
    play sound "audio/unlock.wav"

    a "Look under this ledger—a brass star key! That should open the dome."
    jump telescope_check

label telescope_check:
    scene bg_observatory
    show marcus thinking at center

    if has_star_key == True:
        $ trust += 2
        m "You found the star key! Turning the mechanism now..."
        stop music
        play music "audio/comet_theme.ogg"
        "The dome slides open, revealing the silver comet blazing across the sky."
        return
    else:
        m "It's bolted shut. Without the star key, we can't open the dome tonight."
        stop music
        "The comet passes unseen behind the closed iron shutters."
        return
