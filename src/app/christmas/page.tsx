import { getChristmasMovies } from '@/lib/tmdb';
import MediaCard from '@/components/MediaCard';
import Pagination from '@/components/Pagination';

export const metadata = { title: 'Christmas Movies | WleedMovie' };

export default async function ChristmasPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const requestedPage = Number(sp.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 500) : 1;
  const result = await getChristmasMovies(page);

  return (
    <div className="catalog-page content-shell">
      <div className="catalog-heading">
        <h1>Christmas Movies</h1>
        <p>{result.totalResults.toLocaleString()} movies for the holiday season</p>
      </div>
      {result.results.length ? (
        <>
          <div className="catalog-grid">
            {result.results.map((item, index) => <MediaCard key={item.id} item={item} index={index} />)}
          </div>
          <Pagination currentPage={result.page} totalPages={result.totalPages} baseUrl="/christmas" searchParams={sp} />
        </>
      ) : (
        <div className="empty-state"><p>Christmas movies are unavailable right now. Please try again shortly.</p></div>
      )}
    </div>
  );
}
