import Link from "next/link";
import { CreditCard, MapPin, Search, User } from "lucide-react";

export function BottomNav() {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 z-50 w-full h-16 bg-background/80 backdrop-blur-xl border-t border-border">
      <div className="grid h-full max-w-lg grid-cols-4 mx-auto font-medium">
        <Link href="/" className="inline-flex flex-col items-center justify-center px-5 hover:bg-muted group">
          <Search className="w-5 h-5 mb-1 text-muted-foreground group-hover:text-primary transition-colors" />
          <span className="text-[10px] text-muted-foreground group-hover:text-primary transition-colors">探索</span>
        </Link>
        <Link href="/location" className="inline-flex flex-col items-center justify-center px-5 hover:bg-muted group">
          <MapPin className="w-5 h-5 mb-1 text-muted-foreground group-hover:text-primary transition-colors" />
          <span className="text-[10px] text-muted-foreground group-hover:text-primary transition-colors">附近</span>
        </Link>
        <Link href="/dashboard" className="inline-flex flex-col items-center justify-center px-5 hover:bg-muted group">
          <CreditCard className="w-5 h-5 mb-1 text-muted-foreground group-hover:text-primary transition-colors" />
          <span className="text-[10px] text-muted-foreground group-hover:text-primary transition-colors">錢包</span>
        </Link>
        <Link href="/profile" className="inline-flex flex-col items-center justify-center px-5 hover:bg-muted group">
          <User className="w-5 h-5 mb-1 text-muted-foreground group-hover:text-primary transition-colors" />
          <span className="text-[10px] text-muted-foreground group-hover:text-primary transition-colors">我的</span>
        </Link>
      </div>
    </nav>
  );
}
