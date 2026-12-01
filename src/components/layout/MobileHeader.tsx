export function MobileHeader() {
  return (
    <header className="sticky top-0 z-50 w-full h-14 bg-background/80 backdrop-blur-xl border-b border-border flex items-center px-4 shadow-sm">
      <div className="flex-1">
        {/* Placeholder for left action (e.g. Back button) */}
      </div>
      <div className="flex-1 text-center font-bold text-lg text-primary tracking-tight">
        PaySmart
      </div>
      <div className="flex-1 flex justify-end">
        {/* Placeholder for right action */}
      </div>
    </header>
  );
}
