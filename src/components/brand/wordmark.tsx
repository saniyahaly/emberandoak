import Image from "next/image";
import Link from "next/link";

export function Wordmark({ light = false }: { light?: boolean }) {
  return <Link href="/" className="inline-flex min-h-11 shrink-0 items-center gap-2.5">
    <Image src={light ? "/brand/monogram-copper.svg" : "/brand/monogram-forest.svg"} alt="" width={39} height={39} unoptimized />
    <span className="font-serif text-[1.4rem] leading-none tracking-[-.035em]">Ember &amp; Oak</span>
  </Link>;
}
