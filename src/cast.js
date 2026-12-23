// Gift Express · articulated winter figurines. The stage owns the root transform.
(() => {
  'use strict';
  const T = window.THREE;
  const PI = Math.PI, sides = [-1, 1];
  const ivory = 0xfff5df, white = 0xfffdf6, gold = 0xffbf42;
  const red = 0xe82338, leather = 0x482d37, eye = 0x291c29;
  // Coat, knitwear, trim, hair, trousers, boots, cheeks.
  const palettes = {
    santa: [red, ivory, 0xb81531, white, 0x982038, 0x3b2732, 0xffb48c],
    dad:   [0x145479, 0xe87024, 0xffbf57, 0x452d2b, 0x333a53, 0x693932, 0xffbf94],
    mom:   [0xc33359, 0xffe4be, 0xff9493, 0x722f2b, 0x57293f, 0x782941, 0xffc3a2],
    boy:   [0x253555, 0x3a83ee, 0xb9eafa, 0x21202b, 0x283456, 0x253148, 0xffbe92],
    girl:  [0xa07ee7, 0xffe5d0, 0xed6192, 0x5c302e, 0x49416c, 0x7a3f56, 0xffc5a6],
    me:    [0xffa528, 0x008c86, 0x78edca, 0x593026, 0x294363, 0x734230, 0xffbf98],
    custom:[0x197c87, 0xffbb41, ivory, 0x512d2c, 0x253e5b, 0x583737, 0xffc8a0]
  };
  function joint(parent, x = 0, y = 0, z = 0) {
    const part = new T.Group();
    parent.add(part);
    part.position.set(x, y, z);
    return part;
  }

  // Bake all the coloured parts of a rigid limb into one indexed mesh. This
  // keeps a nose, a row of buttons or an embroidered stripe from adding calls.
  function sculpt(parent, finish) {
    const pos = [], normals = [], colors = [], indices = [];
    function put(g, color, x, y, z, sx, sy, sz, rz = 0, ry = 0, rx = 0) {
      g.scale(sx, sy, sz);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      const p = g.attributes.position, n = g.attributes.normal;
      const c = new T.Color(color), offset = pos.length / 3;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
        normals.push(n.getX(i), n.getY(i), n.getZ(i));
        colors.push(c.r, c.g, c.b);
      }
      if (g.index) {
        for (const i of g.index.array) indices.push(offset + i);
      } else {
        for (let i = 0; i < p.count; i++) indices.push(offset + i);
      }
      g.dispose();
    }
    function oval(c, x, y, z, sx, sy = sx, sz = sx, rz = 0, ry = 0, rx = 0) {
      const n = sx >= .29 ? 26 : sx >= .09 ? 16 : 10;
      put(new T.SphereGeometry(1, n, Math.ceil(n * .64)), c, x, y, z, sx, sy, sz, rz, ry, rx);
    }
    function ring(c, x, y, z, radius, tube, depth = 1, face = false, rz = 0) {
      put(new T.TorusGeometry(radius, tube, 8, radius > .28 ? 36 : 24), c,
        x, y, z, 1, depth, 1, rz, 0, face ? 0 : PI / 2);
    }
    function curve(c, r, pts, steps = 10) {
      const path = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
      put(new T.TubeGeometry(path, steps, r, 7), c, 0, 0, 0, 1, 1, 1);
    }
    function turned(c, profile, depth = 1, bend) {
      const g = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 28);
      if (bend) {
        const a = g.attributes.position;
        for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) + bend(a.getY(i)));
        g.computeVertexNormals();
      }
      put(g, c, 0, 0, 0, 1, 1, depth);
    }
    function done() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      const mesh = new T.Mesh(g, finish);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    return {oval, ring, curve, turned, done};
  }

  function create(id, portrait) {
    if (!Object.hasOwn(palettes, id)) id = 'custom';
    const [coat, knit, accent, hair, pants, boot, skin] = palettes[id];
    const santa = id === 'santa', dad = id === 'dad', mom = id === 'mom';
    const girl = id === 'girl', boy = id === 'boy', beanie = id === 'me' || id === 'custom';
    const root = new T.Group();
    root.name = 'cast-' + id;
    const enamel = new T.MeshPhongMaterial({vertexColors:true, specular:0x231c18, shininess:28});
    const part = obj => sculpt(obj, enamel);
    const hips = joint(root, 0, .58);
    const chest = joint(hips);
    const head = joint(chest, 0, 1.035, .022);
    const arms = [], elbows = [], legs = [];
    const w = santa ? .425 : dad ? .369 : .334;

    for (const s of sides) {
      const leg = joint(hips, s * .16);
      legs.push(leg);
      const l = part(leg);
      l.oval(pants, 0, -.135, 0, .135, .241, .13);
      l.oval(boot, 0, -.368, 0, .139, .148, .141);
      l.oval(boot, 0, -.458, .064, .149, .111, .218);
      l.oval(santa ? leather : ivory, 0, -.518, .066, .152, .062, .221);
      l.ring(santa || girl ? ivory : knit, 0, -.28, 0, .128, .026, 1.025);
      l.ring(santa || dad ? gold : accent, 0, -.318, 0, .133, .009, 1.015);
      if (boy || dad || beanie) {
        for (let k = 0; k < 2; ++k) l.oval(ivory, 0, -.362 - k * .036, .14 + k * .035, .061, .01, .013);
      }
      l.done();

      const arm = joint(chest, s * (w - .075), .425, 0);
      arms.push(arm);
      const upper = part(arm);
      upper.oval(coat, 0, -.122, 0, .135, .256, .138);
      upper.done();
      const elbow = joint(arm, 0, -.241, .014);
      elbows.push(elbow);
      const a = part(elbow);
      a.oval(coat, 0, -.069, .008, .129, .187, .136, 0, 0, -.19);
      a.ring(santa ? ivory : accent, 0, -.133, .021, .114, .036);
      a.ring(santa ? ivory : knit, 0, -.171, .026, .111, .028);
      const glove = santa ? ivory : (mom || girl ? knit : boot);
      a.oval(glove, 0, -.272, .04, .105, .145, .125);
      a.oval(glove, -.048*s, -.243, .14, .055, .085, .058, -.43*s);
      a.done();
    }

    const b = part(chest);
    b.turned(coat, [[0,-.12],[w*.7,-.12],[w*.94,-.083],[w,-.008],[w,.11],
      [w*.94,.31],[w*.93,.43],[w*.8,.51],[w*.51,.564],[0,.574]], .87);
    b.ring(santa ? ivory : accent, 0, -.044, 0, w*.89, santa ? .068 : .038, .87);
    if (santa) {
      b.oval(ivory, 0, .17, .348, .06, .293, .047);
      b.turned(leather, [[.37,.052],[.43,.052],[.437,.062],[.43,.168],[.42,.18],[.36,.18]], .88);
      const buckle = [[-.08,.06,.386],[-.09,.071,.386],[-.09,.155,.386],[-.08,.166,.386],
        [.08,.166,.386],[.09,.155,.386],[.09,.071,.386],[.08,.06,.386],[-.08,.06,.386]];
      b.curve(gold, .018, buckle, 32);
      b.oval(gold, .045,.114,.392,.055,.012,.01);
    } else {
      for (const s of sides) {
        b.curve(accent, .012, [[s*w*.76,.076,w*.61],[s*w*.603,.141,w*.721],[s*w*.447,.206,w*.776]]);
      }
      b.curve(boot, .01, [[0,-.027,w*.868],[0,.134,w*.872],[0,.353,w*.812]]);
      for (let i=0; i<3; ++i) b.oval(gold, 0, .045+i*.123, w*(i===2 ? .823 : .868), .027,.027,.018);
      // Two overlapping rolls of wool, a hanging scarf and contrasting stitches.
      b.oval(knit, .16,.297,w*.796,.084,.215,.051,.28);
      for (let i=0; i<2; ++i) b.oval(accent,.212-i*.011,.137+i*.035,w*.918,.071,.012,.013,.28);
      b.ring(knit, 0,.467,.04,.295,.082,.933,false,-.108);
      b.ring(knit, 0,.533,.034,.296,.081,.95,false,.11);
      b.ring(accent, 0,.547,.034,.37,.011,.95,false,.11);
    }
    b.done();

    const h = part(head);
    const blink = joint(head, 0,-.046,.423);
    const mouth = joint(head, 0, santa ? -.219 : -.177, santa ? .528 : .449);
    const roundMouth = joint(head,0,santa ? -.23 : -.191,santa ? .521 : .451);
    const ball = joint(head, santa ? .559 : .018, santa ? .435 : .665, santa ? .06 : 0);
    // Photo mode keeps the entire circular crop in front of the knitted hood.
    if (portrait) {
      h.oval(coat, 0,.012,-.086,.531,.532,.414);
      h.ring(coat,0,.009,.096,.402,.128,1,true);
      h.ring(knit,0,.009,.214,.452,.086,1,true);
      h.ring(ivory,0,.009,.279,.439,.046,1,true);
      const tex = new T.CanvasTexture(portrait);
      tex.colorSpace = T.SRGBColorSpace;
      const disk = new T.CircleGeometry(.421, 64);
      const coords = disk.attributes.position;
      coords.setZ(0, .058);
      const face = new T.Mesh(disk,new T.MeshBasicMaterial({map:tex,toneMapped:false}));
      face.position.set(0,.009,.31);
      head.add(face);
    } else {
      h.oval(skin, 0,0,0,.495,.471,.466);
      for (const s of sides) {
        h.oval(skin,.471*s,-.036,.003,.084,.099,.085);
        h.oval(0xf59479,.497*s,-.041,.069,.038,.046,.026);
        if (mom) h.oval(gold,.492*s,-.138,.077,.039);
        h.oval(0xff827a,.291*s,-.127,.352,.079,.041,.018,-.12*s,.673*s,-.27);
        h.oval(santa ? ivory : hair,.179*s,.075,.43,.086,santa ? .035 : .019,.02,-.16*s,.365*s);
      }
      const eyes = part(blink);
      for (const s of sides) {
        eyes.oval(eye,.176*s,0,.004,.052,.073,.034,0,.37*s);
        eyes.oval(0x7b4130,.176*s,-.037,.03,.035,.019,.009,0,.37*s);
        eyes.oval(white,.174*s-.015,.027,.036,.017);
        eyes.oval(white,.172*s+.016,-.017,.036,.007);
        if (mom || girl) eyes.oval(hair,.227*s,.034,-.008,.039,.012,.015,.45*s,.48*s);
      }
      eyes.done();
      h.oval(santa ? 0xff8768 : 0xf79878,0,-.095,.468,santa ? .092 : .041,santa ? .075 : .033,santa ? .093 : .037);
      const lips = part(mouth);
      lips.oval(0x672437,0,0,0,.084,.052,.015);
      lips.oval(0xff8290,0,-.025,.009,.053,.021,.009);
      lips.oval(white,0,.031,.011,.059,.011,.008);
      const smile = lips.done().geometry.attributes.position;
      for (let i=0; i<smile.count; i++) {
        smile.setY(i, smile.getY(i)+.046*(smile.getX(i)/.084)**2);
      }
      const gasp = part(roundMouth);
      gasp.oval(0x602038,0,0,0,.045,.057,.015);
      gasp.oval(0xff8a87,0,-.03,.011,.031,.016,.007);
      gasp.done();
      if (dad) {
        for (const s of sides) {
          h.ring(0x3a2830,s*.185,-.039,.474,.135,.014,.87,true);
          h.oval(gold,s*.313,-.011,.474,.017);
          h.curve(0x3a2830,.012,[[s*.316,-.022,.474],[s*.421,.002,.317],[s*.5,.004,.02]]);
        }
        h.curve(0x3a2830,.014,[[-.054,-.026,.474],[0,-.009,.498],[.054,-.026,.474]]);
      }
      if (santa) {
        h.oval(ivory,0,-.216,.105,.511,.342,.375);
        for (const s of sides) {
          h.oval(white,.427*s,-.079,.13,.097,.238,.155,-s*.21);
          for (let i = 0; i < 3; i++) {
            h.oval(white,s*(.368-.127*i),-.231-.104*i,.252+.041*i,.136,.17,.141);
          }
          h.oval(white,s*.113,-.143,.473,.161,.065,.069,-s*.285);
          h.oval(ivory,s*.22,-.165,.449,.079,.047,.049,s*.16);
        }
        h.oval(white,0,-.469,.308,.125,.13,.13);
      } else {
        h.oval(hair,0,.086,-.078,.517,.485,.485);
        if (mom || girl) {
          h.oval(hair,0,-.186,-.23,.509,.407,.291);
          if (mom) {
            h.oval(hair,-.145,.479,-.188,.244,.202,.242);
            h.ring(gold,-.146,.416,-.187,.228,.018,1,false,.123);
          }
          for (const s of sides) {
            h.oval(hair,s*.437,.014,.134,.092,.239,.164,s*.149);
            h.oval(hair,s*.407,-.209,-.077,.131,.242,.18,-s*.151);
            if (girl) {
              h.oval(knit,s*.502,-.035,.003,.097,.178,.169);
              h.oval(accent,s*.561,-.032,.003,.062,.137,.126);
              h.oval(ivory,s*.614,-.019,.015,.019,.057,.057);
            }
          }
          if (girl) h.curve(knit,.048,[[-.524,0,0],[-.451,.33,0],[-.22,.519,0],[0,.56,0],[.22,.519,0],[.451,.33,0],[.524,0,0]],24);
          h.oval(hair,-.181,.267,.271,.302,.13,.167,.515);
          h.oval(hair,.251,.252,.243,.215,.125,.168,-.615);
          if (girl) {
            for (const s of sides) h.oval(accent,.312+s*.055,.267,.419-.023*s,.061,.051,.035,.421*s);
            h.oval(gold,.312,.267,.439,.037);
          }
        } else if (beanie) {
          for (let i=-2; i<=2; ++i) h.oval(hair,i*.135,.198,.335-i*i*.022,.103,.097,.094,.46);
        } else {
          h.oval(hair,.337,.199,.19,.14,.181,.179,.235);
          h.oval(hair,-.345,.21,.183,.135,.201,.171,-.42);
          for (let i=0; i<4; ++i) {
            const x = -.287+i*.135;
            h.oval(hair,x,(boy ? .223 : .297)+i*.021,.31-.75*x*x,.123,boy ? .211 : .182,.138,-.66-i*.078);
          }
          if (boy) {
            h.oval(hair,-.071,.18,.366,.077,.137,.081,-.48);
            h.oval(hair,.168,.205,.297,.101,.182,.118,.511);
          } else {
            for (const s of sides) h.oval(0x927569,.431*s,.088,.134,.046,.112,.071,.21*s);
          }
        }
      }
    }
    if (santa && !portrait) {
      h.turned(red, [[0,.174],[.477,.174],[.482,.266],[.455,.391],[.381,.52],
        [.286,.621],[.18,.669],[.094,.671],[.015,.657]], .98, y => .26 * Math.pow(Math.max(0,y-.19)/.49,2));
      h.oval(red,.402,.544,.028,.206,.112,.127,-.602);
      h.ring(ivory,0,.227,.009,.452,.097,.981,false,-.069);
      const puff = part(ball);
      puff.oval(white,0,0,0,.139);
      puff.done();
    } else if (portrait) {
      ball.position.set(0,.572,-.06);
      const puff = part(ball);
      puff.oval(knit,0,0,0,.112);
      puff.done();
      for (const s of sides) {
        h.oval(knit,.504*s,.033,-.028,.079,.139,.143);
        h.oval(accent,.554*s,.033,-.03,.045,.092,.096);
      }
    } else if (beanie) {
      h.oval(coat,0,.253,-.023,.5,.358,.474);
      h.ring(coat,0,.252,0,.45,.088,.954);
      h.ring(accent,0,.231,0,.534,.012,.954);
      h.ring(knit,0,.266,0,.534,.012,.954);
      h.oval(ivory,0,.262,.514,.081,.078,.021);
      for (let i=0; i<3; i++) h.oval(knit,0,.262,.534,.012,.055,.006,PI*i/3);
      const puff = part(ball);
      puff.oval(knit,0,0,0,.109);
      puff.done();
    }
    h.done();

    // Absolute time, no incremental state. Scrubbing to a frame and exporting it
    // produces the same expression, including the short asymmetric blink.
    root.userData.pose = function pose(t = 0, action = 'idle') {
      const walk = action === 'walk', wave = action === 'wave', give = action === 'give';
      const cheer = action === 'cheer', surprise = action === 'surprise';
      const rhythm = t * 9.4, step = Math.sin(rhythm), breath = Math.sin(t*3.5);
      const up = .5 - .5*Math.cos(t * 12);
      const jump = cheer ? Math.pow(up,.86)*.129 : 0;
      hips.position.y = .58 + jump - (walk ? .028*step*step : 0);
      chest.position.y = .009*breath;
      chest.rotation.x = give ? .151 : surprise ? -.104 : walk ? .055 : .014*breath;
      chest.rotation.y = walk ? step*.115 : .036*Math.sin(t*2.42);
      chest.rotation.z = walk ? step*.043 : wave ? -.073 : .019*Math.cos(t*2.42);
      head.rotation.x = give ? .046 : surprise ? -.146 : cheer ? -.131+.047*up : .031*breath;
      head.rotation.y = wave ? .104*Math.cos(t*5) : .062*Math.sin(t*2);
      head.rotation.z = wave ? .125 : surprise ? -.096 : .041*Math.sin(3*t+.54);
      const phase = (t+.51)%3.58;
      blink.scale.y = surprise ? 1.27 : Math.max(.074,Math.min(1,Math.abs(phase-2.28)*13));
      mouth.visible = !surprise;
      roundMouth.visible = surprise;
      mouth.scale.y = cheer || wave ? .931+.116*breath : .717;
      ball.position.y = (portrait ? .572 : santa ? .435 : .665) + .026 * Math.sin(t*(cheer || walk ? 11 : 4));
      for (let i=0; i<2; i++) {
        const s = sides[i];
        const leg = legs[i], arm = arms[i];
        leg.rotation.x = walk ? s*step*.49 : cheer ? .084*up : 0;
        leg.rotation.z = s*(cheer ? .103*up : .025);
        // Elevation of our ellipsoidal boot sole, so the stance foot always
        // rests on the stage while the other foot lifts during its swing.
        const a = Math.sin(leg.rotation.x), b = Math.cos(leg.rotation.x);
        const sole = .066*a + .518*b + Math.hypot(.221*a,.062*b);
        leg.position.y = walk ? sole - hips.position.y + .073*Math.max(0,-s*Math.cos(rhythm)) : 0;
        let spread = .219+.021*breath, reach = .109;
        let bend = 0;
        if (walk) { reach = s*step*.62; spread=.258; }
        if (wave && s === 1) { spread=1.834; reach=.403; bend=.607+.417*Math.sin(t*12.3); }
        if (give) { reach=1.495+.067*breath; spread=.202; }
        if (cheer) { spread=1.889+.099*up; reach=.325; bend=.632+.204*up; }
        if (surprise) { spread=1.114+.062*breath; reach=.647; }
        arm.rotation.set(-reach,0,spread*s,'ZXY');
        elbows[i].rotation.z = bend*s;
      }
    };
    root.userData.pose();
    return root;
  }
  window.Cast = {create};
})();
