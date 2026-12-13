const paths={
type:'M3 6V4h18v2M12 4v16M8 20h8',
upload:'M3 15v5h18v-5M12 16V3m-6 6 6-6 6 6',download:'M3 15v5h18v-5M12 3v13m-5-5 5 5 5-5',sheet:'M2 5h20v14H2zM12 5v2m0 4v2m0 4v2',turn:'M7 6H3l4-4M3 6h11a7 7 0 0 1 0 14H9', info:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0M12 11v5m0-9v.2',

order:'M5 4h3m8 0h3a1 1 0 0 1 1 1v16H4V4h1M8 3h8v4H8zM8 12h8m-8 4h5',
file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h7m-7 4h5',
size:'M5 3h14v18H5zM8 7h2m-2 4h3m-3 4h2',
print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zm11-3h1',
bind:'M6 3h14v18H6zM3 7h5m-5 5h5m-5 5h5m2-14v18',
scan:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M3 12h18m-13-4h8m-8 8h5',
warn:'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v5m0 3v.2',
check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8c-1 .35-1 1-1 2M12 17h.01',
expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',down:'m6 9 6 6 6-6',next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',rightLong:'M2 12h19m-6-6 6 6-6 6',
layers:'m2 8 10-5 10 5-10 5zm0 4 10 5 10-5M2 16l10 5 10-5',minus:'M5 12h14',plus:'M5 12h14M12 5v14',reset:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m13-4a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
replay:'M3 4v6h6M4 9a9 9 0 1 1 .5 7M10 8l6 4-6 4Z',undo:'M3 10h12a6 6 0 0 1 0 12h-4M9 4l-6 6 6 6',
drag:'M4 9a10 5 0 1 0 16 0 10 5 0 1 0-16 0M2 13l3-4 4 3m3-7V2m0 20v-6',mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v5',tap:'M9 12V5a2 2 0 0 1 4 0v6c3-1 8 1 8 4l-2 6H9l-6-7q1-3 3-1l3 2Z',
close:'M5 5l14 14M5 19 19 5',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
book:'M12 6c-2-2-6-2-10-2v15q6-1 10 1 4-2 10-1V4q-7 0-10 2v14',
move:'M4 8h16l-4-4m4 12H4l4 4',
};
export const icon=name=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
