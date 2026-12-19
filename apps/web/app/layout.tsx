import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import "./global.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://convex-emails.vercel.app"),
  title: {
    default: "convex-emails · Transactional email for Convex",
    template: "%s · convex-emails",
  },
  description:
    "Queue email in the same Convex mutation as your app data. Prevent duplicate jobs, track delivery, and keep recipient blocks across providers.",
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  );
}
