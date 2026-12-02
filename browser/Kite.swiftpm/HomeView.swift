import SwiftUI

/// The new-tab page: a search pill and your favorites as letter tiles.
struct HomeView: View {
    @EnvironmentObject private var store: BrowserStore
    let isPrivate: Bool
    let onSearchTap: () -> Void

    private let columns = [GridItem(.adaptive(minimum: 76, maximum: 96), spacing: 18)]

    var body: some View {
        ScrollView {
            VStack(spacing: 26) {
                Spacer(minLength: 36)

                KiteMark(size: 68, isPrivate: isPrivate)

                VStack(spacing: 6) {
                    Text(isPrivate ? "Private Tab" : "Kite")
                        .font(.system(size: 34, weight: .bold, design: .rounded))
                    if isPrivate {
                        Text("Pages, searches and cookies from private tabs are forgotten when you close them.")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                            .frame(maxWidth: 360)
                    }
                }

                Button(action: onSearchTap) {
                    HStack(spacing: 10) {
                        Image(systemName: "magnifyingglass")
                        Text("Search \(store.engine.name) or type an address")
                            .lineLimit(1)
                        Spacer(minLength: 0)
                    }
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, 18)
                    .frame(height: 52)
                    .background(Color(.secondarySystemBackground), in: Capsule())
                    .overlay(Capsule().stroke(Color.primary.opacity(0.06)))
                }
                .buttonStyle(.plain)
                .frame(maxWidth: 560)

                if !store.bookmarks.isEmpty {
                    VStack(alignment: .leading, spacing: 14) {
                        Text("Favorites")
                            .font(.headline)
                        LazyVGrid(columns: columns, alignment: .leading, spacing: 18) {
                            ForEach(store.bookmarks) { bookmark in
                                Button { store.open(bookmark.url) } label: {
                                    FavoriteTile(title: bookmark.title)
                                }
                                .buttonStyle(.plain)
                                .contextMenu {
                                    Button { store.newTab(isPrivate: isPrivate, url: bookmark.url) } label: {
                                        Label("Open in New Tab", systemImage: "plus.square.on.square")
                                    }
                                    Button(role: .destructive) {
                                        store.bookmarks.removeAll { $0.id == bookmark.id }
                                    } label: {
                                        Label("Remove", systemImage: "trash")
                                    }
                                }
                            }
                        }
                    }
                    .frame(maxWidth: 560)
                }
                Spacer(minLength: 24)
            }
            .padding(.horizontal, 20)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.immediately)
        .background(
            LinearGradient(
                colors: isPrivate
                    ? [Color.purple.opacity(0.22), Color(.systemBackground)]
                    : [Color(.systemBackground), Color(.systemBackground)],
                startPoint: .top, endPoint: .center
            )
            .ignoresSafeArea()
        )
    }
}

struct FavoriteTile: View {
    let title: String

    var body: some View {
        VStack(spacing: 7) {
            LetterIcon(title: title, size: 56)
            Text(title)
                .font(.caption)
                .lineLimit(1)
                .foregroundStyle(.primary)
        }
        .frame(maxWidth: .infinity)
    }
}

/// A coloured tile with the site's first letter: no favicon downloads needed.
struct LetterIcon: View {
    let title: String
    var size: CGFloat = 40

    private static let palette: [Color] = [.orange, .red, .pink, .purple, .indigo, .blue, .teal, .green, .brown]

    private var color: Color {
        let sum = title.unicodeScalars.reduce(0) { $0 &+ Int($1.value) }
        return Self.palette[abs(sum) % Self.palette.count]
    }

    var body: some View {
        Text(String(title.first ?? "•").uppercased())
            .font(.system(size: size * 0.45, weight: .semibold, design: .rounded))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(color.gradient, in: RoundedRectangle(cornerRadius: size * 0.26, style: .continuous))
    }
}

extension Color {
    /// Kite's vermilion.
    static let kite = Color(red: 0.90, green: 0.26, blue: 0.16)
    /// The paper the kite flies over.
    static let paper = Color(red: 0.953, green: 0.937, blue: 0.902)
}

/// The kite from the app icon, drawn as a shape so it stays crisp at any size.
struct KiteGlyph: Shape {
    func path(in rect: CGRect) -> Path {
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(x: rect.minX + x * rect.width, y: rect.minY + y * rect.height)
        }
        var path = Path()
        path.move(to: p(0.66, 0))
        path.addLine(to: p(1, 0.53))
        path.addLine(to: p(0.14, 1))
        path.addLine(to: p(0, 0.30))
        path.closeSubpath()
        return path
    }
}

struct KiteMark: View {
    var size: CGFloat = 64
    var isPrivate = false

    var body: some View {
        ZStack {
            if isPrivate {
                Image(systemName: "eyeglasses")
                    .font(.system(size: size * 0.45, weight: .bold))
            } else {
                KiteGlyph()
                    .fill(Color.kite)
                    .frame(width: size * 0.46, height: size * 0.5)
            }
        }
        .foregroundStyle(.white)
        .frame(width: size, height: size)
        .background(
            LinearGradient(
                colors: isPrivate
                    ? [.purple, .indigo]
                    : [Color.paper, Color.paper],
                startPoint: .topLeading, endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: size * 0.27, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: size * 0.27, style: .continuous)
                .stroke(Color.primary.opacity(0.15), lineWidth: 1)
        )
    }
}

/// Live matches from bookmarks and history while typing in the address bar.
struct SuggestionsView: View {
    @EnvironmentObject private var store: BrowserStore
    let text: String
    let onPick: (URL) -> Void
    let onSearch: () -> Void

    private struct Suggestion: Identifiable {
        var id: String { url.absoluteString }
        let title: String
        let url: URL
        let isBookmark: Bool
    }

    private var matches: [Suggestion] {
        let query = text.trimmingCharacters(in: .whitespaces).lowercased()
        guard !query.isEmpty else { return [] }
        var seen = Set<String>()
        var result: [Suggestion] = []
        let candidates = store.bookmarks.map { Suggestion(title: $0.title, url: $0.url, isBookmark: true) }
            + store.history.map { Suggestion(title: $0.title, url: $0.url, isBookmark: false) }
        for item in candidates where result.count < 6 {
            guard item.title.lowercased().contains(query) || item.url.absoluteString.lowercased().contains(query),
                  seen.insert(item.id).inserted else { continue }
            result.append(item)
        }
        return result
    }

    var body: some View {
        List {
            Button(action: onSearch) {
                HStack(spacing: 12) {
                    Image(systemName: "magnifyingglass")
                        .foregroundStyle(Color.accentColor)
                        .frame(width: 28)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(text).lineLimit(1)
                        Text(store.shortcutDescription(for: text) ?? "Search \(store.engine.name)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
            }
            if !matches.isEmpty {
                Section {
                    ForEach(matches) { item in
                        Button { onPick(item.url) } label: {
                            HStack(spacing: 12) {
                                LetterIcon(title: item.title.isEmpty ? item.url.displayHost : item.title, size: 28)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(item.title.isEmpty ? item.url.displayHost : item.title).lineLimit(1)
                                    Text(item.url.displayHost).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                                }
                                Spacer()
                                if item.isBookmark {
                                    Image(systemName: "star.fill").font(.caption).foregroundStyle(.yellow)
                                }
                            }
                        }
                    }
                }
            }
        }
        .listStyle(.insetGrouped)
        .scrollDismissesKeyboard(.immediately)
        .foregroundStyle(.primary)
    }
}
