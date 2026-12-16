// Vercel runs this on the schedule in vercel.json (weekdays, 10-11 AM Central in winter, 11-noon in summer: the fallback when the files were not both published).
import { GET as reports } from './reports.js';
export const GET = (request) => { const u = new URL(request.url); u.searchParams.set('op', 'cron'); return reports(new Request(u, { headers: request.headers })); };
