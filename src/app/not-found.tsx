import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="h1 mt-2">Az oldal nem található</h1>
      <Link href="/" className="btn-primary mt-8">Vissza a főoldalra</Link>
    </div>
  );
}
