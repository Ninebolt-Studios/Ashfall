#!/usr/bin/env python3
"""Builds kite/Atlas.mobileconfig (plus copies under older names and at atlas/ and nox/): an iPhone/iPad profile that adds Atlas to the Home Screen
as a full-screen web app. Usage: python3 tools/make_atlas_profile.py [URL]"""
import plistlib, sys, uuid
from pathlib import Path

URL = sys.argv[1] if len(sys.argv) > 1 else "https://ninebolt-studios.github.io/Ashfall/kite/"
root = Path(__file__).resolve().parent.parent / "kite"
icon = (root / "atlas-touch.png").read_bytes()

# Fixed UUIDs, so installing a newer profile replaces the old one instead of adding a second icon.
ns = uuid.uuid5(uuid.NAMESPACE_URL, "ninebolt.kite-browser")
clip_uuid = str(uuid.uuid5(ns, "webclip")).upper()
profile_uuid = str(uuid.uuid5(ns, "profile")).upper()

profile = {
    "PayloadContent": [{
        "FullScreen": True,
        "Icon": icon,
        "IsRemovable": True,
        "Label": "Atlas",
        "PayloadDescription": "Adds the Atlas search browser to your Home Screen.",
        "PayloadDisplayName": "Atlas",
        "PayloadIdentifier": "io.github.ninebolt-studios.kite.webclip",
        "PayloadType": "com.apple.webClip.managed",
        "PayloadUUID": clip_uuid,
        "PayloadVersion": 1,
        "Precomposed": True,
        "URL": URL,
    }],
    "PayloadDescription": "Installs Atlas, a small, fast, quiet search browser, on your Home Screen. Remove it any time in Settings → General → VPN & Device Management.",
    "PayloadDisplayName": "Atlas",
    "PayloadIdentifier": "io.github.ninebolt-studios.kite",
    "PayloadOrganization": "Ninebolt Studios",
    "PayloadRemovalDisallowed": False,
    "PayloadType": "Configuration",
    "PayloadUUID": profile_uuid,
    "PayloadVersion": 1,
}
data = plistlib.dumps(profile)
# One profile; older names and short addresses keep working (same identifier, so it replaces the old icon).
for rel in ["kite/Atlas.mobileconfig", "kite/Nox.mobileconfig", "kite/Kite.mobileconfig",
            "atlas/Atlas.mobileconfig", "nox/Nox.mobileconfig"]:
    out = root.parent / rel
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(data)
print(f"Wrote Atlas profile → {URL}")
