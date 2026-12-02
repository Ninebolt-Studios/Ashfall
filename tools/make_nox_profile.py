#!/usr/bin/env python3
"""Builds kite/Nox.mobileconfig (and a copy at nox/): an iPhone/iPad profile that adds Nox to the Home Screen
as a full-screen web app. Usage: python3 tools/make_nox_profile.py [URL]"""
import plistlib, sys, uuid
from pathlib import Path

URL = sys.argv[1] if len(sys.argv) > 1 else "https://ninebolt-studios.github.io/Ashfall/kite/"
root = Path(__file__).resolve().parent.parent / "kite"
icon = (root / "nox-touch.png").read_bytes()

# Fixed UUIDs, so installing a newer profile replaces the old one instead of adding a second icon.
ns = uuid.uuid5(uuid.NAMESPACE_URL, "ninebolt.kite-browser")
clip_uuid = str(uuid.uuid5(ns, "webclip")).upper()
profile_uuid = str(uuid.uuid5(ns, "profile")).upper()

profile = {
    "PayloadContent": [{
        "FullScreen": True,
        "Icon": icon,
        "IsRemovable": True,
        "Label": "Nox",
        "PayloadDescription": "Adds the Nox search browser to your Home Screen.",
        "PayloadDisplayName": "Nox",
        "PayloadIdentifier": "io.github.ninebolt-studios.kite.webclip",
        "PayloadType": "com.apple.webClip.managed",
        "PayloadUUID": clip_uuid,
        "PayloadVersion": 1,
        "Precomposed": True,
        "URL": URL,
    }],
    "PayloadDescription": "Installs Nox, a small, fast, quiet search browser, on your Home Screen. Remove it any time in Settings → General → VPN & Device Management.",
    "PayloadDisplayName": "Nox",
    "PayloadIdentifier": "io.github.ninebolt-studios.kite",
    "PayloadOrganization": "Ninebolt Studios",
    "PayloadRemovalDisallowed": False,
    "PayloadType": "Configuration",
    "PayloadUUID": profile_uuid,
    "PayloadVersion": 1,
}
data = plistlib.dumps(profile)
out = root / "Nox.mobileconfig"
out.write_bytes(data)
# Older links keep working: same profile under the old name, and a short /nox/ address.
(root / "Kite.mobileconfig").write_bytes(data)
alias = root.parent / "nox"
alias.mkdir(exist_ok=True)
(alias / "Nox.mobileconfig").write_bytes(data)
print(f"Wrote {out} → {URL}")
