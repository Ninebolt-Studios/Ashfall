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

                NoxMark(size: 68, isPrivate: isPrivate)

                VStack(spacing: 6) {
                    Text(isPrivate ? "Private Tab" : "Nox")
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
    /// Nox's moonlight gold.
    static let nox = Color(red: 0.95, green: 0.76, blue: 0.31)
}

struct NoxMark: View {
    var size: CGFloat = 64
    var isPrivate = false

    var body: some View {
        Image(systemName: isPrivate ? "eyeglasses" : "moon.stars.fill")
            .font(.system(size: size * 0.46, weight: .semibold))
            .foregroundStyle(isPrivate ? Color(red: 0.56, green: 0.69, blue: 1) : Color.nox)
            .frame(width: size, height: size)
            .background(Color.black, in: RoundedRectangle(cornerRadius: size * 0.27, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: size * 0.27, style: .continuous)
                    .stroke(Color.white.opacity(0.15), lineWidth: 1)
            )
    }
}
