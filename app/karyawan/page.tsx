import type { ComponentType } from 'react';
import ClientPage from './ClientPage';
export const runtime = 'edge';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
const DynamicClient = ClientPage as ComponentType<Record<string, unknown>>;
export default function Page(p: Record<string, unknown>){return <DynamicClient {...p}/>;}
