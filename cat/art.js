// All poses are individually illustrated. Anchor each full frame at the
// contact point on the blanket, accounting for tail and paw movement.
window.XixiArt = (() => {
  const images = {};
  const pending = {};
  const {sin, cos, PI} = Math;
  function load(key) {
    if (!pending[key]) {
      const img = new Image();
      img.decoding = 'async';
      pending[key] = new Promise((resolve, reject) => {
        img.onload = () => { images[key] = img; resolve(img); };
        img.onerror = () => { delete pending[key]; reject(new Error(key)); };
        img.src = 'cat/' + key + '.webp';
      });
    }
    return pending[key];
  }
  // Source x, width, horizontal pivot, baseline, scale. Rows are 512px high.
  const leaps = [
    [0, 475, 235, 464, 1.07], [481, 478, 719, 459, 1.05],
    [968, 568, 1240, 403, 1.12], [0, 474, 234, 440, 1.1],
    [512, 463, 734, 452, .98], [991, 545, 1246, 433, 1.04]
  ];
  const ground = {rest:476, knead:467, look:474, snack:470, walk:436};
  function cat(c, pose, x, y, scale, direction = 1) {
    let [key, i] = pose;
    if (!images[key]) { key = 'rest'; i = 0; }
    let start = (i % 3) * 512, w = 512;
    let anchor = start + (key === 'walk' ? 242 : 256), foot = ground[key], size = 1;
    if (key === 'chase') {
      [start,w,anchor,foot,size] = leaps[i];
    } else if (key === 'roll') {
      foot = [441,439,454,443,446,442][i];
    } else if (key === 'walk') {
      size = 1.09;
    } else if (key === 'rest' && i >= 3) {
      start = [0,508,1023][i-3];
      w = [505,512,513][i-3];
      foot = [475,470,473][i-3];
    }
    c.save();
    c.translate(x,y);
    c.scale(direction * scale * size, scale * size);
    c.drawImage(images[key],start,i < 3 ? 0 : 512,w,512,start-anchor,-foot,w,512);
    c.restore();
  }

  // The yarn rotates around the ball rather than the loose end of the thread.
  const icons = [
    [50,64,412,418,256,270], [525,114,468,304,757,264],
    [1058,68,453,404,1256,262], [34,531,439,452,250,757],
    [510,624,491,283,753,765], [1025,568,504,406,1274,772]
  ];
  function toy(c, index, x, y, width, angle = 0) {
    if (!images.toys) return;
    const [left,top,w,h,cx,cy] = icons[index];
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.scale(width/w,width/w);
    c.drawImage(images.toys,left,top,w,h,left-cx,top-cy,w,h);
    c.restore();
  }
  function shadow(c, x, y, rx, ry, strength) {
    c.save();
    c.translate(x,y);
    c.scale(rx,ry);
    const g = c.createRadialGradient(0,0,.1,0,0,1);
    g.addColorStop(0,'#503022');
    g.addColorStop(1,'#50302200');
    c.fillStyle = g;
    c.globalAlpha *= strength;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }

  function dreams(c, x, y, t, dark = false) {
    c.save();
    c.fillStyle = dark ? '#fde4a2' : '#746681';
    for (let i=0; i<3; i++) {
      const f = (t*.38+i/3)%1;
      c.globalAlpha = sin(f*PI)*.95;
      c.font = 'italic 600 '+(13+f*13)+'px Georgia,serif';
      c.fillText('z',x+22*f+5*sin(f*7),y-56*f);
    }
    c.restore();
  }
  const heart = new Path2D('M0 7C-18 -4 -5 -13 0 -6C5 -13 18 -4 0 7Z');
  const star = new Path2D('M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10');
  function particle(c, kind, x, y, age, variant) {
    c.save();
    const chunk = kind === 'crumb' || kind === 'chip';
    const rise = chunk ? 130*age-158*age*age : 71*age;
    c.translate(x+cos(variant*4.55)*age*51,y-rise*(.75+variant*.07));
    c.rotate(age*(chunk ? 6 : .52)*sin(variant*9));
    c.globalAlpha = Math.min(1,(1-age)*3);
    const size = .55 + .7*sin(age*PI);
    c.scale(size,size);
    if (chunk) {
      c.fillStyle = variant%2 ? '#aa6837' : '#edb054';
      c.fillRect(-2,-2,kind === 'chip' ? 9 : 5,4);
    } else {
      c.fillStyle = kind === 'heart' ? '#f67d79' : '#fff198';
      c.strokeStyle = '#fff9e0';
      const path = kind === 'heart' ? heart : star;
      c.fill(path);
      c.stroke(path);
    }
    c.restore();
  }
  return {load,cat,toy,shadow,dreams,particle};
})();
