export const tra = (trang, than, dau) => Response.json(than, { status: trang, headers: { 'Cache-Control': 'no-store', ...dau } });
