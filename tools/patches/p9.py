def patch(p, pairs):
    s=open(p,encoding='utf-8').read()
    for a,b,*c in pairs:
        n=c[0] if c else 1
        assert s.count(a)==n, (p,a[:70], s.count(a))
        s=s.replace(a,b)
    open(p,'w',encoding='utf-8').write(s)
patch('src/scene.js',[
 ("vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y);\n        vec3 col; float heat = 0.0, al;","vec2 p = vec2((vUv.x - 0.5) * aspect * 0.5, vUv.y);\n        vec3 col; float heat = 0.0, al;"),
 ("          m = mix(m, m.brg, 0.5 + 0.5 * sin(t * 0.4 + p.x * 2.0));\n","          m = mix(m, m.grb, 0.35 + 0.35 * sin(t * 0.4 + p.x * 2.0));\n"),
 ("armUnit.position.set(RAIL_X - 0.42, 0, 0);","armUnit.position.set(RAIL_X, 0, 0);"),
 ("armUnit.position.x = px == null ? RAIL_X - 0.42 : pageToWorld(px, 0)[0];","armUnit.position.x = px == null ? RAIL_X : pageToWorld(px, 0)[0];"),
])
patch('src/game.js',[("    const park = PW * 0.95;","    const park = 1175;       // page pixels of the parking place over the right rail")])
patch('src/printart.js',[("k.arc(g / 2, g / 2, g * 0.43, 0, TAU); k.fill(); c.save();","k.arc(g / 2, g / 2, g * 0.56, 0, TAU); k.fill(); c.save();")])
print('ok')
