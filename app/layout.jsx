import "@/app/globals.css";

export const metadata = {
  title: "studyroom - Virtual Study Spaces",
  description: "Join collaborative, AI-enhanced study rooms to focus, solve doubt queries, and track analytics.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-background text-text-body antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
