import { PageContent } from "@/components/ClubSections";
import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 overflow-x-clip pt-16 md:pt-20">
        {children}
        <PageContent />
      </main>
      <Footer />
    </div>
  );
}
