// swift-tools-version: 5.9

// Nox: a lightweight, search-first web browser for iPhone and iPad.
// Open this folder in Swift Playgrounds (iPad or Mac) or Xcode to build and run it.

import PackageDescription
import AppleProductTypes

let package = Package(
    name: "Nox",
    platforms: [
        .iOS("17.0")
    ],
    products: [
        .iOSApplication(
            name: "Nox",
            targets: ["AppModule"],
            bundleIdentifier: "com.ninebolt.nox",
            displayVersion: "1.0",
            bundleVersion: "1",
            appIcon: .asset("AppIcon"),
            accentColor: .presetColor(.yellow),
            supportedDeviceFamilies: [
                .pad,
                .phone
            ],
            supportedInterfaceOrientations: [
                .portrait,
                .landscapeRight,
                .landscapeLeft,
                .portraitUpsideDown(.when(deviceFamilies: [.pad]))
            ]
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: "."
        )
    ]
)
