const paths={
  minus:'M5 12h14',
  pencil:'M15 5l4 4M4 16 16.5 3.5a2.83 2.83 0 0 1 4 4L8 20l-5 1z',
  dashboard:'M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z M14 4q0-1 1-1h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1z M3 15q0-1 1-1h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1z M14 15q0-1 1-1h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1z',
  activity:'M2 12h5l3-9 4 18 3-9h5',
  connections:'M9 15l6-6M11 6l1.5-1.5a5 5 0 1 1 7 7L18 13M6 11l-1.5 1.5a5 5 0 1 0 7 7L13 18',
  right:'M9 6l6 6-6 6', left:'M15 6l-6 6 6 6',down:'M6 9l6 6 6-6',plus:'M12 5v14M5 12h14',
  calendar:'M8 3v4m8-4v4M4 10h16M6 5h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V7q0-2 2-2Z',
  clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6.5V12l3.5 2',
  arrow:'M4 12h16m-6-6 6 6-6 6', x:'M6 6l12 12M6 18 18 6',
  sync:'M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6m6 6a9 9 0 0 1-15 5l-3-3m0 6v-6h6',
  exercise:'M6 4 4 6a1.5 1.5 0 0 0 0 2l1 1 4-4-1-1a1.5 1.5 0 0 0-2 0ZM2 4l2 2m1 3-1 1 3 3 6-6-3-3-1 1m9 15 2-2a1.5 1.5 0 0 0 0-2l-1-1-4 4 1 1a1.5 1.5 0 0 0 2 0Zm4 0-2-2m-1-3 1-1-3-3-6 6 3 3 1-1m-6-8 4 4m-2-6 4 4',
  study:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  github:'M9 22v-3.4c-3.5 1-3.5-1.8-5-2.3m11 5.7v-3.8a3 3 0 0 0-.8-2.1C17 15.8 20 14.8 20 9.8a5 5 0 0 0-1.4-3.5 4.5 4.5 0 0 0-.1-3.5S17.4 2.4 15 4a13 13 0 0 0-6 0C6.6 2.4 5.5 2.8 5.5 2.8a4.5 4.5 0 0 0-.1 3.5A5 5 0 0 0 4 9.8c0 5 3 6 5.8 6.3A3 3 0 0 0 9 18.2v1',
  steps:'M4 16c-1-3-1-8 2-9 3-.8 5 4 4 8zM5 19l4-.7q1 3-1.5 3.5Q5 22 5 19ZM20 11c1-3 1-8-2-9-3-.8-5 4-4 8zm-1 3-4-.7q-1 3 1.5 3.5Q19 17 19 14Z',
  custom:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
  check:'M5 12l5 5 9-10',timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 12 3-4m3-2 2-2',
  badge:'M8 4Q12-1 16 4q5-1 5 5 4 3 0 7-1 5-5 5-4 4-8 0-5 0-5-5-4-4 0-7 0-6 5-5ZM8.5 12l2.3 2.5 5-5',
  photo:'M4 5h16q1 0 1 1v13q0 1-1 1H4q-1 0-1-1V6q0-1 1-1ZM4 18l5-5 3 3 4-5 5 5M9 9h.1',
  run:'M15 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M5 11l2-4 5 1 4 4h4m-8-4-2 6 6 2-1 6m-6-6-2 3H2'
}
export function icon(name,size=18) {
  let content='<path d="'+paths[name]+'"/>'
  if(name==='dots')content='<path stroke-width="3" d="M5 12h.1 M12 12h.1 M19 12h.1"/>'
  if(name==='strava')content='<path fill="#fc5200" stroke="none" d="M8 0 1 14h4l3-6 3 6h4L8 0zm7 24 5-10h-3l-2 4-2-4h-3z"/>'
  if(name==='heart')content='<path fill="#ff4764" stroke="none" d="M12 22C-10 7 8-2 12 7 17-2 34 7 12 22"/>'
  if(name==='gitmark')content='<path stroke="none" fill="#202124" d="M12 1a11 11 0 0 0-3.5 21.4v-3c-3.2.8-3.3-1.6-4.4-2.3 1.7-.6 1.6 2.2 4.5 1.1l.6-1.5C5.5 16 3.3 12 5.9 8.5L6 5.6l3.3 1.2a10 10 0 0 1 5.4 0L18 5.6l.1 2.9C21 12 18.5 16 14.8 16.7c1.1 1.2.7 2.2.7 5.7A11 11 0 0 0 12 1"/>'
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+content+'</svg>'
}
