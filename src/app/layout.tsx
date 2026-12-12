import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KnowYourIQ",
  description: "A reasoning test you play, and a five-minute habit after it.",
  icons: { icon: "/brand/knowyouriq-mark.svg" },
};

// White canvas, so the status bar matches the page top.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800;900&display=swap"
        />
      </head>
      <body>
        <div className="sheet">
          <header className="masthead">
            <a href="/" aria-label="KnowYourIQ home">
              <img className="wm" src="/brand/knowyouriq-wordmark.svg" alt="KnowYourIQ" width={150} height={32} />
              <img className="wm-rev" src="/brand/knowyouriq-wordmark-reversed.svg" alt="" width={150} height={32} />
            </a>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
