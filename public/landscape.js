export function landscape(){
  const canvas=document.createElement('canvas')
  const w=1152,h=216,scale=2
  canvas.width=w*scale
  canvas.height=h*scale
  const c=canvas.getContext('2d')
  c.scale(scale,scale)
  let seed=7394
  const r=()=> (seed=seed*16807%2147483647)/2147483647
  function grad(x,y,x1,y1,...colors) {
    const g=c.createLinearGradient(x,y,x1,y1)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  function fill(col,x=0,y=0,width=w,height=h) {
    c.fillStyle=col
    c.fillRect(x,y,width,height)
  }
  function path(col,d) { c.fillStyle=col;c.fill(new Path2D(d)) }
  function disc(col,x,y,R) {
    c.fillStyle=col;c.beginPath();c.arc(x,y,R,0,Math.PI*2);c.fill()
  }
  fill(grad(0,0,0,130,'#ffcca5','#ffe4b7','#ffebc5'))
  const glow=c.createRadialGradient(785,78,20,785,78,175)
  glow.addColorStop(0,'#fff5ce');glow.addColorStop(1,'#ffe5b600')
  fill(glow)
  disc(grad(0,31,0,107,'#ff8042','#ffb453'),785,77,41)
  function rough(x,y,X,Y,noise) {
    if(Math.abs(X-x)+Math.abs(Y-y)<2) return 'L'+X+' '+Y
    let mx=(X+x)/2,my=(Y+y)/2+(r()-.5)*noise
    return rough(x,y,mx,my,noise*.64)+rough(mx,my,X,Y,noise*.64)
  }
  function ridge(points,n) {
    let d='M'+points[0].join(' ')
    for(let i=1;i<points.length;i++)d+=rough(...points[i-1],...points[i],n)
    return d
  }
  for(const [x,y,k] of [[580,52,1],[436,84,1],[885,34,.7],[1070,16,1.25],[704,81,.45],[1040,55,.62]]) {
    c.save();c.translate(x,y);c.scale(k,k)
    path('#fff7dbbb',ridge([[-100,2],[-60,0],[-50,-6],[-26,-5],[-6,-14],[17,-12],[30,-18],[48,-14],[62,-4],[100,-2],[112,1]],4)+'Z')
    fill('#fff7db88',-34,4,108,1.4);fill('#fff7db88',-65,7,52,.9)
    c.restore()
  }
  function range(points,color,n) {
    path(color,ridge(points,n)+'L1170 240H0Z')
  }
  range([[275,132],[485,94],[529,102],[607,70],[665,102],[710,86],[764,104],[800,99],[880,68],[914,80],[1034,40],[1155,60]],'#f6be8a',12)
  range([[260,130],[444,105],[527,75],[580,103],[628,88],[707,122],[735,114],[778,122],[870,90],[910,72],[977,98],[1130,41],[1155,54]],grad(0,75,0,144,'#d69071','#ffcd94'),10)
  const peaks=[[697,150],[858,109],[895,91],[930,84],[972,53],[988,58],[1003,44],[1027,66],[1057,76],[1095,58],[1160,94]]
  range(peaks,grad(0,56,0,145,'#836e70','#ecad82'),8)
  for(const [x,y,k] of [[1003,44,1],[972,53,.68],[1095,58,.7],[930,84,.38]]) {
    c.save();c.translate(x,y);c.scale(k,k)
    path('#ffcf99',ridge([[-82,53],[-43,29],[-29,24],[-15,13],[0,0],[-6,16],[-16,21],[-16,26],[-28,30],[-38,38]],5))
    path('#ffe2ac',ridge([[-38,29],[-11,10],[0,0],[-5,11],[-10,12],[-14,17],[-18,18]],3))
    path('#f8b881',ridge([[0,0],[22,22],[19,21],[15,20],[2,8],[5,15]],2))
    path('#715f674d',ridge([[0,2],[10,27],[35,48],[9,37],[-2,27],[-9,36]],6))
    c.restore()
  }
  range([[280,160],[380,116],[474,132],[545,101],[573,111],[589,108],[681,141],[773,152],[861,129],[948,113],[1050,91],[1160,68]],grad(0,85,0,157,'#696675','#d29373'),9)
  range([[365,171],[462,130],[530,123],[575,138],[602,131],[658,150],[742,158],[839,147],[933,134],[1002,106],[1043,111],[1153,87]],grad(0,100,0,159,'#464f5a','#a48475'),7)
  fill(grad(0,157,0,216,'#ffdb9d','#f3ae76'),360,157)
  for(let i=0;i<480;i++) {
    const y=r()*57+157
    fill(i%2?'#fff8c699':'#af705540',580+r()*410,y,r()*34,.25+r()*.65)
    fill('#fffacb',780+(r()-.5)*(y-149)*1.3,y,r()*15,.7)
  }
  function tree(x,y,H,color) {
    fill(color,x-H*.011,y-H,H*.022,H)
    const a=H*(.16+r()*.1)
    let d='M'+x+' '+(y-H)
    for(let side of [-1,1]) {
      for(let i=1;i<=19;i++) {
        let b=i/22, z=y-H+b*H, dx=side*a*b*(.7+r()*.6)
        d+='L'+(x+dx)+' '+z+'l'+(-dx*.45)+' '+(-H*.026)+'L'+(x+dx*.39)+' '+(z+.018*H)
      }
      d+='L'+x+' '+(y-H)
    }
    path(color,d)
  }
  function forest(points,color,size) {
    const shore=points.at(-1)[1]<200 && points[0][1]<200
    const left=points[0][0]<750
    const base=shore ? (left?points.at(-1)[1]:points[0][1]) : 226
    path(color,ridge(points,4)+'L'+points.at(-1)[0]+' '+base+'H'+points[0][0]+'Z')
    for(let i=1;i<points.length;i++) {
      let [a,b]=points[i-1], [X,Y]=points[i]
      for(let x=a;x<X;x+=.7+r()*size*.07) {
        const H=(.18+r()**2)*size*Math.min(1,(left?points.at(-1)[0]-x:x-points[0][0])/70)
        tree(x,Math.min(base,b+(Y-b)*(x-a)/(X-a)+3),H,color)
      }
    }
  }
  forest([[307,149],[475,132],[552,145],[608,156],[704,164],[741,170]],'#76736c',9)
  forest([[811,168],[897,154],[953,145],[1081,109],[1160,103]],'#535a59',11)
  path('#ffcc8c','M590 171H773L605 178ZM1100 169H775L995 179Z')
  forest([[350,180],[453,136],[517,160],[571,166],[634,182],[710,193]],'#465659',18)
  forest([[861,185],[976,158],[1096,122],[1160,112]],'#32484a',20)
  fill('#ffbc8380',654,193,103,1)
  forest([[410,201],[502,173],[570,186],[686,212],[755,221]],'#273e42',33)
  forest([[782,224],[882,195],[971,177],[1002,163],[1070,166],[1158,120]],'#1e3436',23)
  for(const [x,y,H] of [[563,201,56],[586,203,44],[602,209,65],[638,218,40],[1120,163,110],[1101,169,78],[1148,159,136],[1084,176,52],[915,201,41],[893,211,50],[865,217,32]]) tree(x,y,H,'#1e3536')
  path('#192c2d',ridge([[850,227],[925,201],[953,176],[948,169],[961,161],[1008,156],[1024,164],[1077,160],[1160,139]],3)+'V240Z')
  // A lone hiker on the rocky overlook
  c.save();c.translate(986,158);c.scale(1.07,1.07)
  path('#1a2a2a','M-4 -22L5 -22L4 -13L7 -1L9 0H3L0 -15L-6 -1L-6 1H-12L-9 -2L-6 -15Z')
  disc('#20292a',-2,-38,3.7)
  path('#20292a','M-7 -39L-4 -41L1 -41L2 -39Z M-4 -36H1L2 -31H-4Z M-10 0L-8 -24L-7 -25L-9 0Z')
  path('#f45d20','M-5 -33L2 -35L6 -30L6 -18L-5 -18L-5 -26L-7 -21L-10 -22L-8 -29Z')
  path('#ac3a19','M-1 -34L4 -34L7 -20L-1 -19Z')
  path('#292c28','M1 -32Q7 -35 8 -30L9 -22L7 -20H2Z')
  c.restore()
  for(const [x,y,k] of [[663,51,.9],[687,37,1.15],[708,50,.65],[643,66,.55],[875,63,.55]]) {
    c.save();c.translate(x,y);c.scale(k,k);c.rotate((r()-.5)*.7)
    path('#5c4938','M-8 -4Q-3 -4 0 0Q4 -4 9 -3Q3 -2 0 2Q-4 -3 -8 -4');c.restore()
  }
  fill(grad(285,0,658,0,'#fff3e3','#fff3e3','#fff2dfe6','#fff0d84a','#ffe8d000'))
  const p=c.getImageData(0,0,canvas.width,canvas.height)
  for(let i=0;i<p.data.length;i+=4) {
    const noise=(r()+r()-1)*16
    for(let j=0;j<3;j++)p.data[i+j]+=noise
  }
  c.resetTransform()
  c.putImageData(p,0,0)
  return canvas
}
