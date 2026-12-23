import Link from 'next/link';

export function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <Link href="/" aria-label="UpMart.lk home" className="inline-flex items-center gap-0.5 shrink-0">
      <img src="/brand/upmart-bag.png" alt="" aria-hidden="true" className="mr-2 h-10 w-10 object-contain" />
      <img src="/brand/upmart-logo-wordmark.png" alt="" aria-hidden="true" className="h-[29px] w-[102px] object-contain" />
      <span className={`ml-0.5 mt-2 text-[12px] font-extrabold tracking-[-.3px] ${footer ? 'text-slate-400' : 'text-[#8C929B]'}`}>.lk</span>
    </Link>
  );
}
