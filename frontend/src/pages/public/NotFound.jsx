import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePageMeta } from '../../components/store/ui';

export default function NotFound() {
  usePageMeta({ title: 'Page not found' });
  return (
    <div className="wrap flex min-h-[80vh] flex-col items-center justify-center pt-[var(--hdr)] text-center">
      <p className="display text-[7rem] italic leading-none text-peacock/20 sm:text-[10rem]">404</p>
      <h1 className="display -mt-4 text-4xl text-ink sm:text-5xl">This page has <em className="italic text-peacock">wandered off</em></h1>
      <p className="mt-4 max-w-sm text-stone">The link may be old or mistyped. Our collection is just a step away.</p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link to="/collections" className="btn-ink">Browse the collection <ArrowRight size={15} /></Link>
        <Link to="/" className="btn-line">Back home</Link>
      </div>
    </div>
  );
}
