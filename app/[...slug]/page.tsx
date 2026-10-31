import { allRoutes } from '@/lib/slug';
import Page from '../page';

// every page and tab of the app has its own address; the app itself works out which to show
export const dynamicParams = false;
export const generateStaticParams = () => allRoutes().map((slug) => ({ slug }));

export default Page;
