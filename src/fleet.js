// Gift Express · painted toy vehicles. The long axis is X, running towards +X.
(() => {
  'use strict';
  const T = window.THREE;
  const {sin, cos, PI} = Math;
  const sides = [-1, 1];
  const red = 0xe61d37, wine = 0x960f30;
  const gold = 0xffbb35, pale = 0xffde77, cream = 0xfff5dc;
  const ink = 0x252339, navy = 0x133553, sky = 0x89def7;

  function pivot(parent, name, x = 0, y = 0, z = 0) {
    const group = new T.Group();
    group.name = name;
    group.position.set(x, y, z);
    if (parent) parent.add(group);
    return group;
  }

  // One vertex-coloured mesh per rigid assembly, plus a separate mesh for
  // self-lit details. Geometry is local to each hinge, with no external assets.
  function paint(parent, lit = false) {
    const xyz = [], normal = [], rgb = [], index = [];
    function add(g, color, x = 0, y = 0, z = 0, rz = 0, ry = 0, rx = 0) {
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      const c = new T.Color(color), offset = xyz.length / 3;
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        xyz.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
        normal.push(n.getX(i), n.getY(i), n.getZ(i));
        rgb.push(c.r, c.g, c.b);
      }
      if (g.index) {
        for (const i of g.index.array) index.push(i + offset);
      } else {
        for (let i = 0; i < p.count; i++) index.push(i + offset);
      }
      g.dispose();
    }
    function oval(c, x, y, z, a, b = a, d = a, rz = 0, ry = 0, rx = 0) {
      const n = a > .44 ? 28 : a > .125 ? 18 : a > .051 ? 12 : 9;
      add(new T.SphereGeometry(1, n, Math.ceil(n * .63)).scale(a, b, d), c, x, y, z, rz, ry, rx);
    }
    function bar(c, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) {
      add(new T.BoxGeometry(w, h, d), c, x, y, z, rz, ry, rx);
    }
    function tube(c, r, pts, steps = 0) {
      const path = new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v)));
      add(new T.TubeGeometry(path, steps || 3 * pts.length, r, 7), c);
    }
    function pole(c, a, b, r1, r2 = r1) {
      const from = new T.Vector3(...a), to = new T.Vector3(...b);
      const dir = to.clone().sub(from);
      const g = new T.CylinderGeometry(r2, r1, dir.length(), 14);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()));
      add(g, c, ...from.lerp(to, .5).toArray());
    }
    function plate(c, path, d, bevel, x, y, z, rz = 0, ry = 0, rx = 0) {
      const g = new T.ExtrudeGeometry(path, {
        depth:d, curveSegments:7, bevelSegments:3, bevelThickness:bevel, bevelSize:bevel
      });
      add(g.translate(0, 0, -d / 2), c, x, y, z, rz, ry, rx);
    }
    function star(c, x, y, z, r, ry = 0, rz = 0) {
      const path = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const a = i * PI / 5, radius = i % 2 ? .502 * r : r;
        path[i ? 'lineTo' : 'moveTo'](sin(a) * radius, cos(a) * radius);
      }
      path.closePath();
      plate(c, path, .009, .007, x, y, z, rz, ry);
    }
    function bake(flatBase = false) {
      // Give the curved runners a flat contact patch on the y=0 plane.
      if (flatBase) {
        for (let i = 1; i < xyz.length; i += 3) xyz[i] = Math.max(0, xyz[i]);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
      geo.setIndex(index);
      const mat = lit ? new T.MeshBasicMaterial({vertexColors:true}) :
        new T.MeshPhongMaterial({vertexColors:true, shininess:43, specular:0x464141});
      const mesh = new T.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = !lit;
      parent.add(mesh);
      return mesh;
    }
    return {add, oval, bar, tube, pole, plate, star, bake};
  }

  function parcel(p, x, z, size, height, color, ribbon) {
    const top = .45 + height;
    p.bar(color, x, .45 + height / 2, z, size, height, size);
    p.bar(color, x, top - .034, z, size + .026, .073, size + .026);
    p.bar(ribbon, x, .45 + height / 2, z, .055, height + .015, size + .032);
    p.bar(ribbon, x, .45 + height / 2, z, size + .032, height + .015, .055);
    for (const s of sides) {
      p.tube(ribbon, .019, [[x,top+.018,z],[x+.082*s,top+.098,z],
        [x+.13*s,top+.065,z],[x+.091*s,top+.03,z],[x,top+.018,z]], 13);
    }
    p.oval(ribbon, x, top+.025, z, .04);
  }

  function sleigh() {
    const root = pivot(null, 'sleigh');
    const car = pivot(root, 'carriage'), p = paint(car), bulbs = paint(car,true);
    // Deck surface at .45, leaving an open area for a standing passenger.
    p.bar(wine, -.048,.342,0, 1.84,.118,1.017);
    p.bar(gold, -.048,.394,0, 1.85,.041,1.04);
    p.bar(0xb8372d, -.048,.432,0, 1.82,.036,1.004);
    p.bar(red, -.969,.655,0, .113,.61,1.06, .197);
    p.pole(gold, [-1.038,.972,-.558], [-1.038,.972,.558], .045);
    p.bar(red, .866,.575,0, .102,.445,1.08,-.297);
    p.pole(gold, [.939,.794,-.551], [.939,.794,.551], .042);
    p.star(gold, .937,.599,0, .135, PI/2,-.297);
    parcel(p, -.712,-.24,.362,.665,0x069984,pale);
    parcel(p, -.715,.224,.337,.497,0x3c85d8,cream);

    // Raised ends, a low scallop in the middle and gold beading along the edge.
    const side = new T.Shape();
    side.moveTo(-.888,.322);
    side.bezierCurveTo(-1.01,.361,-.979,.711,-1.096,.916);
    side.bezierCurveTo(-1.129,1.01,-1.018,1.064,-.91,.988);
    side.bezierCurveTo(-.625,.789,-.542,.681,-.167,.681);
    side.bezierCurveTo(.242,.681,.426,.599,.745,.795);
    side.bezierCurveTo(.961,.927,1.085,.782,1.016,.632);
    side.bezierCurveTo(.946,.474,.905,.322,.756,.322);
    side.closePath();
    for (const s of sides) {
      const at = (x,y,z) => [x,y,z*s];
      p.plate(red, side, .082,.025,0,0,s*.532);
      p.tube(gold,.031,[at(-.968,.914,.585),at(-1.077,.939,.585),at(-1.025,1.011,.585),
        at(-.898,.979,.585),at(-.54,.742,.585),at(-.197,.692,.585),at(.35,.669,.585),
        at(.627,.738,.585),at(.899,.853,.585),at(1.026,.737,.585),at(.963,.644,.585)],42);
      p.tube(gold,.022,[at(-.943,.487,.597),at(-.87,.361,.597),
        at(-.68,.35,.597),at(.695,.35,.597),at(.847,.378,.597),at(.936,.515,.597)],24);
      p.star(pale,-.09,.504,s*.603,.12);
      for (const d of sides) {
        p.tube(pale,.011,[at(-.09+.175*d,.488,.605),at(-.09+.344*d,.463,.605),
          at(-.09+.521*d,.488,.605),at(-.09+.614*d,.57,.605)],12);
        p.oval(pale,-.09+.614*d,.57,s*.604,.023);
      }
      for (let i = 0; i < 11; i++) {
        const x = -.856 + i*.169;
        const y = .62 + .88*Math.max(0,-x-.41)**1.6 + .965*Math.max(0,x-.46)**1.61;
        const color = [0xffeb9f,0x73ffcb,0xffb6cd,0xfffbe9][i%4];
        if (i !== 5) bulbs.oval(color,x,y,.602*s,.024);
      }

      // Two brass scroll runners and curved trusses.
      p.tube(gold,.053,[at(-1.137,.166,.444),at(-1.126,.089,.444),at(-.949,.054,.444),
        at(-.734,.053,.444),at(0,.053,.444),at(.606,.053,.444),
        at(.824,.054,.444),at(1.041,.118,.444),at(1.159,.314,.444),at(1.122,.43,.444),
        at(1.035,.43,.444),at(1.018,.372,.444)],38);
      p.oval(gold,-1.137,.166,.444*s,.053);
      p.oval(pale,1.018,.372,.444*s,.061);
      for (const d of sides) {
        p.tube(gold,.048,[at(.736*d,.32,.443),at(.491*d,.196,.443),
          at(.318*d,.072,.443)],8);
        p.tube(gold,.031,[at(.489*d,.196,.443),at(.598*d,.094,.443),
          at(.782*d,.074,.443)],8);
      }
      // Traces attach just behind the deer's shoulders.
      p.oval(pale,.915,.673,.573*s,.05);
      p.tube(wine,.018,[at(.914,.674,.575),at(1.396,.51,.408),at(1.86,.515,.28),
        at(2.329,.647,.182)],18);
      p.tube(gold,.008,[at(.914,.684,.587),at(1.396,.522,.418),at(1.86,.527,.289),
        at(2.329,.659,.193)],18);
    }
    p.bake(true);
    const lighting = bulbs.bake();
    const run = reindeer(root);
    root.userData.pose = (t = 0) => {
      lighting.material.color.setScalar(.85 + .15 * cos(t * 5.6));
      run(t);
    };
    root.userData.pose();
    return root;
  }

  function reindeer(root) {
    const fur = 0xc56c36, muzzle = 0xffdeb2, cocoa = 0x69362d;
    const body = pivot(root, 'reindeer', 2.203,.57,0), p = paint(body);
    p.oval(fur,0,0,0,.414,.228,.208);
    p.oval(muzzle,.024,-.086,0,.338,.153,.183);
    p.oval(fur,-.417,.093,0,.135,.077,.081,-.53);
    p.oval(muzzle,-.436,.064,0,.111,.055,.07,-.53);
    p.oval(fur,.234,.139,0,.157,.277,.166,-.406);
    p.oval(muzzle,.302,.091,0,.11,.202,.145,-.431);
    p.oval(red,.263,.174,0,.179,.059,.182,-.391);
    p.oval(gold,.425,.082,0,.064);
    p.oval(cocoa,.48,.064,0,.012,.01,.035);
    for (const s of sides) {
      for (const [x,y,z] of [[-.243,.061,.161],[-.167,.1,.17],[-.125,.041,.193]]) {
        p.oval(muzzle,x,y,z*s,.025,.019,.011,0,-.34*s);
      }
      p.tube(wine,.026,[[.119,.215,0],[.147,.122,s*.164],[.184,.012,s*.191],
        [.219,-.128,s*.128],[.218,-.183,0]],12);
      p.oval(gold,.158,.063,.185*s,.042);
      p.oval(gold,.342,.12,.142*s,.037);
    }
    p.bake();

    const head = pivot(body,'head',.321,.349,0), h = paint(head);
    h.oval(fur,0,0,0,.236,.218,.211);
    h.oval(muzzle,.171,-.066,0,.15,.111,.156);
    h.oval(red,.297,-.032,0,.089,.083,.098);
    h.oval(0xfff6ec,.354,.008,.043,.016);
    for (const s of sides) {
      h.oval(ink,.106,.013,.182*s,.036,.051,.018,0,.456*s);
      h.oval(cream,.112,.034,.197*s,.012);
      h.oval(0xff907f,.075,-.044,.194*s,.042,.018,.009,0,.284*s);
      h.tube(cocoa,.007,[[.22,-.114,s*.139],[.249,-.131,s*.107],[.274,-.114,s*.082]],7);
      h.oval(fur,-.165,.093,.183*s,.128,.069,.063,-.466,.506*s);
      h.oval(0xf2ac83,-.145,.104,.226*s,.082,.039,.017,-.537,.506*s);
      // Joined tines with rounded tips, staggered in depth.
      const main = [[-.07,.127,.105*s],[-.128,.252,.135*s],
        [-.209,.315,.181*s],[-.264,.435,.217*s]];
      const forks = [[main[1],[-.054,.298,.153*s],[-.039,.379,.18*s]],
        [main[2],[-.302,.319,.195*s],[-.359,.377,.199*s]]];
      for (const branch of [main,...forks]) {
        const r = branch === main ? .034 : .026;
        h.tube(cocoa,r,branch,9);
        h.oval(cocoa,...branch[branch.length-1],r);
      }
    }
    h.bake();
    const legs = [];
    for (const front of sides) for (const side of sides) {
      const joint = pivot(body,'leg',front*.216,-.052,side*.11);
      const leg = paint(joint);
      leg.oval(fur,0,-.092,0,.093,.174,.082,-.139*front);
      leg.pole(fur,[-.021*front,-.164,0],[.011,-.393,0],.059,.047);
      leg.pole(muzzle,[.01,-.347,0],[.012,-.418,0],.051,.059);
      leg.oval(cocoa,.03,-.441,0,.077,.056,.062);
      leg.bake();
      legs.push({joint,front,side});
    }
    return t => {
      const phase = t * 10.7;
      body.position.y = .576 + .052 * cos(phase) ** 2;
      body.rotation.z = .038 * sin(phase);
      head.rotation.y = -.28 + .102 * sin(2.65 * t);
      head.rotation.z = .049 * sin(phase + .52) - .018;
      for (const {joint,front,side} of legs) {
        const gait = phase + side * .52;
        joint.rotation.z = front * (.578 * cos(gait) + .083);
        joint.position.y = -.052 + .028 * Math.max(0,sin(gait)*front);
      }
    };
  }

  function heli() {
    const root = pivot(null, 'helicopter');
    const p = paint(root), bulbs = paint(root, true);
    const rotor = pivot(root,'rotor',-.134,1.307,0);
    const tail = pivot(root,'tail-rotor',-1.734,.857,.122);

    // Lift cabin, curved blue canopy and a lacquered chin.
    p.oval(red,-.092,.656,0,.711,.467,.417);
    p.oval(navy,.322,.681,0,.493,.403,.387,-.241);
    p.oval(red,.222,.476,0,.583,.272,.392,-.097);
    p.oval(wine,.112,.343,0,.428,.153,.289,-.094);
    p.tube(cream,.019,[[.18,1.061,0],[.479,1.031,0],[.703,.903,0],[.794,.763,0],
      [.817,.64,0],[.796,.525,0]],24);
    p.oval(red,-.167,1.049,0,.452,.14,.279);
    p.pole(ink,[-.134,1.076,0],[-.134,1.315,0],.061);
    p.pole(gold,[-.134,1.179,0],[-.134,1.235,0],.082);

    // Swept tail, stabiliser and a capped navigation light.
    p.pole(red,[-.554,.728,0],[-1.78,.852,0],.179,.061);
    p.pole(cream,[-1.379,.811,0],[-1.482,.822,0],.109,.098);
    p.bar(red,-1.472,.826,0,.175,.052,.754);
    const fin = new T.Shape();
    fin.moveTo(-1.707,.563);
    fin.lineTo(-1.838,1.095);
    fin.quadraticCurveTo(-1.87,1.191,-1.727,1.163);
    fin.lineTo(-1.47,.805);
    fin.lineTo(-1.602,.534);
    fin.closePath();
    p.plate(red,fin,.057,.023,0,0,0);
    p.bar(cream,-1.745,1.061,0,.174,.05,.111);
    bulbs.oval(0xff6b4f,-1.788,1.183,0,.043);
    p.pole(ink,[-1.734,.857,-.062],[-1.734,.857,.142],.055);

    for (const s of sides) {
      // Window surrounds, door handles, dashes and engine vents.
      p.oval(cream,-.171,.784,.387*s,.19,.183,.039);
      p.oval(navy,-.171,.786,.399*s,.166,.156,.043);
      p.oval(sky,-.222,.848,.439*s,.058,.015,.006,.66);
      p.tube(red,.033,[[.145,1.086,0],[.171,1.036,.201*s],[.15,.915,.33*s],
        [.116,.787,.396*s],[.108,.604,.416*s]],16);
      p.tube(sky,.013,[[.37,.953,.282*s],[.478,.885,.303*s],[.533,.829,.311*s]],9);
      p.tube(cream,.022,[[-.65,.571,.248*s],[-.352,.54,.379*s],[-.08,.535,.403*s],
        [.222,.546,.39*s],[.488,.543,.35*s],[.693,.548,.244*s],[.807,.534,0]],22);
      p.bar(gold,-.26,.596,.416*s,.108,.028,.016);
      p.star(pale,-.494,.747,.353*s,.107,-s*.355);
      for(let k = 0; k < 3; k++) {
        const x = -.302+.065*k, z = .279*Math.sqrt(1 - ((x+.167)/.452)**2);
        p.oval(wine,x,1.051,z*s,.018,.045,.014,-.233);
      }
      p.oval(gold,.733,.425,.159*s,.069,.062,.071);
      bulbs.oval(0xffedb4,.762,.43,.167*s,.057,.048,.064);

      // Rounded skids and struts, leaving the hook unobstructed.
      p.tube(ink,.038,[[-.738,.109,.337*s],[-.688,.056,.337*s],[-.48,.039,.337*s],
        [-.308,.039,.337*s],[0,.038,.337*s],[.31,.039,.337*s],
        [.48,.039,.337*s],[.672,.072,.337*s],[.724,.163,.337*s]],18);
      p.oval(gold,.725,.161,.337*s,.044);
      p.oval(gold,-.738,.11,.337*s,.043);
      for(const end of sides) {
        p.pole(gold,[end*.292,.363,.173*s],[end*.39,.051,.337*s],.036);
      }
    }
    p.pole(ink,[0,.155,0],[0,.28,0],.056);
    p.add(new T.TorusGeometry(.081,.021,8,22),gold,0,.103,0);
    p.bake(true);
    const nav = bulbs.bake();

    // Yellow-tipped blades share a mesh with their own spinning hub.
    const main = paint(rotor), fan = paint(tail);
    for (const s of sides) {
      main.bar(ink,.594*s,0,0,1.075,.024,.098,0,0,.064);
      main.bar(cream,1.01*s,0,0,.041,.026,.1,0,0,.064);
      main.bar(gold,1.138*s,0,0,.089,.027,.101,0,0,.064);
      fan.bar(ink,.083*s,0,0,.166,.039,.023);
      fan.bar(pale,.164*s,0,0,.048,.039,.024);
      fan.bar(ink,0,.083*s,0,.039,.166,.023);
      fan.bar(pale,0,.164*s,0,.039,.048,.024);
    }
    main.oval(red,0,.015,0,.116,.067,.112);
    main.oval(gold,0,.058,0,.048,.029,.048);
    fan.oval(gold,0,0,.013,.05,.05,.037);
    main.bake();
    fan.bake();
    root.userData.pose = (t = 0) => {
      rotor.rotation.y = t * 23.57 + .083;
      tail.rotation.z = -t * 17.09 + .28;
      nav.material.color.setScalar(.86 + .14*cos(t * 9));
    };
    root.userData.pose();
    return root;
  }

  window.Fleet = {sleigh,heli};
})();
