#!/usr/bin/env python3
"""Builds kite/Kite.mobileconfig: an iPhone/iPad profile that adds Kite to the Home Screen
as a full-screen web app. Usage: python3 tools/make_kite_profile.py [URL]"""
import plistlib, sys, uuid
from pathlib import Path

URL = sys.argv[1] if len(sys.argv) > 1 else "https://ninebolt-studios.github.io/Ashfall/kite/"
root = Path(__file__).resolve().parent.parent / "kite"
icon = (root / "kite-touch.png").read_bytes()

# Fixed UUIDs, so installing a newer profile replaces the old one instead of adding a second icon.
ns = uuid.uuid5(uuid.NAMESPACE_URL, "ninebolt.kite-browser")
clip_uuid = str(uuid.uuid5(ns, "webclip")).upper()
profile_uuid = str(uuid.uuid5(ns, "profile")).upper()

profile = {
    "PayloadContent": [{
        "FullScreen": True,
        "Icon": icon,
        "IsRemovable": True,
        "Label": "kite",
        "PayloadDescription": "Adds the Kite search browser to your Home Screen.",
        "PayloadDisplayName": "Kite",
        "PayloadIdentifier": "io.github.ninebolt-studios.kite.webclip",
        "PayloadType": "com.apple.webClip.managed",
        "PayloadUUID": clip_uuid,
        "PayloadVersion": 1,
        "Precomposed": True,
        "URL": URL,
    }],
    "PayloadDescription": "Installs Kite, a small, fast, quiet search browser, on your Home Screen. Remove it any time in Settings → General → VPN & Device Management.",
    "PayloadDisplayName": "Kite",
    "PayloadIdentifier": "io.github.ninebolt-studios.kite",
    "PayloadOrganization": "Ninebolt Studios",
    "PayloadRemovalDisallowed": False,
    "PayloadType": "Configuration",
    "PayloadUUID": profile_uuid,
    "PayloadVersion": 1,
}
out = root / "Kite.mobileconfig"
out.write_bytes(plistlib.dumps(profile))
print(f"Wrote {out} → {URL}")
