# How the disk image looks when it opens, for dmgbuild.
format = "ULFO"
files = ["dist/Bloody.app"]
symlinks = {"Applications": "/Applications"}
icon = "dist/Bloody.app/Contents/Resources/Bloody.icns"
background = "tools/mac/back.png"
window_rect = ((240, 200), (640, 400))
default_view = "icon-view"
show_status_bar = show_tab_view = show_toolbar = show_pathbar = show_sidebar = False
icon_size = 128
text_size = 14
icon_locations = {"Bloody.app": (170, 150), "Applications": (470, 150)}
