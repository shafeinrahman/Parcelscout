import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "ParcelScout — Internal Land Acquisition GIS",
  description:
    "Internal web GIS tool for screening and analyzing land acquisition parcels.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem('parcelscout_theme')==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="bg-surface-container-lowest font-sans text-body-md text-on-surface antialiased">
        {children}
      </body>
    </html>
  );
}
