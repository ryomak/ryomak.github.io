package main

import (
	"math"
	"math/rand"
	"syscall/js"

	"github.com/ryomak/p5go"
)

const (
	width, height = 640, 400
	columnFrames  = 420.0 // how long the water stands up after a click
	tail          = 9     // points that follow one light
)

// In WebGL mode, x points right, y points down and z points at the viewer. The
// water lies at y = 0.
type vec struct{ x, y, z float64 }

// scene is everything that carries over from one frame to the next.
type scene struct {
	time       float64 // in seconds
	view       camera
	turn, high float64 // how far the camera has followed the mouse
	mouse      vec     // the place on the water, and in z how sure it is
	rings      [6]ring
	column     column

	density                                                         float64  // real pixels per canvas pixel
	ruins, lights, tube                                             js.Value // models
	mirror                                                          js.Value // the picture that the lake shows
	flip                                                            float64  // -1 while the world is drawn upside down
	skyShader, stoneShader, waterShader, streamShader, lightsShader *p5go.Shader
}

// A ring runs over the water from a place that something touched.
type ring struct{ x, z, age float64 } // the age is in seconds

// The column of water stands up after a click.
type column struct {
	x, z   float64
	age    float64 // in frames, 0 when there is none
	height float64 // from 0 to 1
}

func main() {
	keepP5()
	var s scene
	for i := range s.rings {
		s.rings[i].age = 99 // long gone
	}
	p5go.Run("#canvas-detail",
		p5go.Setup(s.setup),
		p5go.MousePressed(func(c *p5go.Canvas, m p5go.MouseEvent) {
			if onCanvas(m.X, m.Y) && s.column.age == 0 {
				s.column = column{x: s.mouse.x, z: s.mouse.y, age: 1}
			}
		}),
		p5go.Draw(func(c *p5go.Canvas) {
			s.time = float64(c.FrameCount()) / 60
			s.followMouse(c)
			s.moveWater(c.FrameCount())
			s.draw(c)
		}),
	)
	select {}
}

func (s *scene) setup(c *p5go.Canvas) {
	// Phones with very dense screens would compute more pixels than anyone sees.
	s.density = math.Min(p5.Call("pixelDensity").Float(), 2)
	p5.Call("pixelDensity", s.density)
	c.CreateCanvas(width, height, p5go.WEBGL)
	c.NoStroke()
	s.ruins, s.lights = buildRuins(c), buildLights(c)
	s.tube = bake(func() { p5.Call("cylinder", 1, 1, 56, 44, false, false) })
	s.mirror = p5.Call("createFramebuffer", map[string]any{
		"width": width, "height": height, "density": 1, "format": p5.Get("UNSIGNED_BYTE"),
	})
	s.skyShader = c.BuildShader(s.skyLook)
	s.stoneShader = c.BuildShader(s.stoneLook)
	s.waterShader = c.BuildShader(s.waterLook)
	s.streamShader = c.BuildShader(s.streamLook)
	s.lightsShader = c.BuildShader(s.lightsLook)
}

// followMouse turns the view a little toward the mouse, and finds the place on
// the water below it.
func (s *scene) followMouse(c *p5go.Canvas) {
	mouseX, mouseY := c.MouseX()/width*2-1, c.MouseY()/height*2-1
	inside := math.Abs(mouseX) < 1 && math.Abs(mouseY) < 1 && c.MouseX()+c.MouseY() > 0
	if !inside {
		mouseX, mouseY = 0, 0
	}
	s.turn += (mouseX*0.16 + 0.10*math.Sin(s.time*0.11) - s.turn) * 0.03
	s.high += (mouseY*8 - s.high) * 0.03
	s.view = newCamera(
		vec{math.Sin(s.turn) * 190, -34 + s.high + math.Sin(s.time*0.4), math.Cos(s.turn)*190 - 20},
		vec{0, -42, -60},
	)
	if !inside {
		s.mouse.z *= 0.96
		return
	}
	s.mouse.x, s.mouse.y = s.view.onWater(mouseX, mouseY)
	s.mouse.z += (1 - s.mouse.z) * 0.05
	if c.FrameCount()%26 == 0 && math.Hypot(c.MouseX()-c.PMouseX(), c.MouseY()-c.PMouseY()) > 0 {
		s.touch(s.mouse.x, s.mouse.y)
	}
}

// touch starts a ring on the water. It takes the place of the oldest one.
func (s *scene) touch(x, z float64) {
	copy(s.rings[1:], s.rings[:])
	s.rings[0] = ring{x, z, 0}
}

// moveWater lets the rings and the column grow older by one frame.
func (s *scene) moveWater(frame int) {
	if frame%150 == 0 { // a drop falls somewhere
		s.touch(rand.Float64()*220-110, 40-rand.Float64()*160)
	}
	for i := range s.rings {
		s.rings[i].age += 1.0 / 60
	}
	w := &s.column
	if w.age == 0 {
		return
	}
	if int(w.age)%30 == 1 {
		s.touch(w.x, w.z)
	}
	w.height = smooth(0, 90, w.age) * smooth(columnFrames, columnFrames-110, w.age)
	if w.age++; w.age > columnFrames {
		w.age = 0
		s.touch(w.x, w.z)
	}
}

func (s *scene) draw(c *p5go.Canvas) {
	// First the world upside down, as the lake shows it.
	s.mirror.Call("begin")
	s.flip = -1
	c.Background(0)
	s.drawWorld(c)
	s.drawGlow(c)
	s.mirror.Call("end")

	s.flip = 1
	c.Background(0)
	s.drawWorld(c)
	s.drawLake(c)
	s.drawGlow(c)
}

// drawWorld draws the sky and the ruins.
func (s *scene) drawWorld(c *p5go.Canvas) {
	// The hidden picture has a camera of its own, so set it up again.
	c.Perspective(math.Pi/3, float64(width)/height, 5, 3000)
	s.view.apply(c)
	gl := p5.Get("drawingContext")

	c.Shader(s.skyShader)
	gl.Call("depthMask", false)
	c.Push()
	p5.Call("resetMatrix")
	c.Rect(0, 0, 1, 1)
	c.Pop()
	gl.Call("depthMask", true)

	c.Push()
	p5.Call("scale", 1, s.flip, 1)
	c.Shader(s.stoneShader)
	p5.Call("model", s.ruins)
	c.Pop()
}

func (s *scene) drawLake(c *p5go.Canvas) {
	c.Shader(s.waterShader)
	c.BeginShape(p5go.TRIANGLE_STRIP)
	for _, p := range [][2]float64{{-1500, 260}, {1500, 260}, {-1500, -1800}, {1500, -1800}} {
		c.Vertex(p[0], 0, p[1])
	}
	c.EndShape()
}

// drawGlow draws the column and the lights. Light only ever adds to what is
// behind it, and hides nothing.
func (s *scene) drawGlow(c *p5go.Canvas) {
	gl := p5.Get("drawingContext")
	c.BlendMode(p5go.ADD)
	gl.Call("depthMask", false)
	c.Push()
	p5.Call("scale", 1, s.flip, 1)
	if s.column.height > 0 {
		c.Shader(s.streamShader)
		p5.Call("model", s.tube)
	}
	c.Shader(s.lightsShader)
	p5.Call("model", s.lights)
	c.Pop()
	gl.Call("depthMask", true)
	c.BlendMode(p5go.BLEND)
}

type camera struct{ eye, look, right, down, back vec }

func newCamera(eye, look vec) camera {
	back := unit(sub(eye, look))
	right := unit(vec{back.z, 0, -back.x})
	return camera{eye: eye, look: look, right: right, down: cross(back, right), back: back}
}

func (v *camera) apply(c *p5go.Canvas) {
	c.Camera(v.eye.x, v.eye.y, v.eye.z, v.look.x, v.look.y, v.look.z, 0, 1, 0)
}

// onWater follows the line of sight through the mouse to the lake.
func (v *camera) onWater(mouseX, mouseY float64) (x, z float64) {
	const wide = 0.5774 // tan(30°), half of the opening angle
	ray := add(scale(v.right, mouseX*wide*width/height), sub(scale(v.down, mouseY*wide), v.back))
	far := -v.eye.y / math.Max(ray.y, 0.11) // not farther than the ruins
	return v.eye.x + ray.x*far, v.eye.z + ray.z*far
}

// buildRuins builds broken arches and crystals that stand in the lake.
func buildRuins(c *p5go.Canvas) js.Value {
	random := rand.New(rand.NewSource(5)) // the same ruins every time
	return bake(func() {
		c.BeginShape(p5go.TRIANGLES)
		buildStones(c, random)
		// Crystals grow in groups. The numbers are the place and the size.
		for _, g := range [][3]float64{{-138, 28, 1.5}, {142, -14, 1.7}, {-50, -190, 1.3}, {62, -205, 1.1}, {-165, -120, 2.4}, {176, -150, 2.6}, {46, -84, 0.55}, {-40, -52, 0.5}} {
			buildCrystals(c, random, g[0], g[1], g[2])
		}
		c.EndShape()
	})
}

func buildStones(c *p5go.Canvas, random *rand.Rand) {
	paint := func() { c.Fill(128+random.Float64()*34, 124+random.Float64()*30, 158+random.Float64()*30) }
	// Two rows of arches lead to the far end of the lake.
	for i := 0; i < 5; i++ {
		for _, side := range []float64{-1, 1} {
			whole := 1.0
			if (i == 1 && side > 0) || (i == 3 && side < 0) {
				whole = 0.42
			}
			buildArch(c, side*(82+float64(i)*3), -10-float64(i)*62, 27, 58+random.Float64()*8, whole, paint)
		}
	}
	// A gate with steps at the end.
	buildArch(c, 0, -300, 44, 104, 1, paint)
	for i := 0.0; i < 4; i++ {
		paint()
		block(c, vec{0, 1 - i*4, -300}, vec{74 - i*8, 5, 30 - i*5}, 0)
	}
	for i := 0; i < 16; i++ { // fallen stones
		paint()
		size := 4 + random.Float64()*8
		block(c, vec{random.Float64()*240 - 120, 1, 30 - random.Float64()*230}, vec{size, size, size * 1.3}, random.Float64()*3)
	}
}

// buildArch builds two pillars and the round part above them. A broken arch
// ends early.
func buildArch(c *p5go.Canvas, x, z, half, tall, whole float64, paint func()) {
	const thick = 7.0
	for _, side := range []float64{-1, 1} {
		top := tall
		if whole < 1 && side > 0 {
			top *= 0.45
		}
		paint()
		block(c, vec{x + side*half, 0, z}, vec{thick * 1.7, 12, thick * 1.7}, 0)
		for y := 0.0; y < top; y += 9 {
			paint()
			block(c, vec{x + side*half, -y - 6, z}, vec{thick, 8.6, thick}, 0.04*math.Sin(y*3+x))
		}
		paint()
		block(c, vec{x + side*half, -top - 4, z}, vec{thick * 1.45, 5, thick * 1.45}, 0)
	}
	const stones = 15
	for i := 0; i < int(stones*whole); i++ {
		a, b := math.Pi*float64(i)/stones+0.012, math.Pi*float64(i+1)/stones-0.012
		inner, outer := half-thick*0.9, half+thick*0.9
		if i == stones/2 {
			outer += 4 // the keystone
		}
		at := func(angle, r, side float64) vec {
			return vec{x - math.Cos(angle)*r, -tall - 6 - math.Sin(angle)*r, z + side*thick*0.95}
		}
		paint()
		solid(c, [8]vec{
			at(a, outer, -1), at(b, outer, -1), at(b, inner, -1), at(a, inner, -1),
			at(a, outer, 1), at(b, outer, 1), at(b, inner, 1), at(a, inner, 1),
		})
	}
}

// buildCrystals builds a group of eight. Those at its edge are short and lean
// outward.
func buildCrystals(c *p5go.Canvas, random *rand.Rand, x, z, size float64) {
	for i := 0; i < 8; i++ {
		angle, far := random.Float64()*2*math.Pi, math.Sqrt(random.Float64())*12*size
		lean := 0.55 * far / (12 * size)
		tall := (17 + 26*random.Float64()) * size * (1.25 - far/(15*size))
		tint := random.Float64()
		c.Fill(70+tint*120, 170-tint*60, 235, 150) // less than full opacity marks a crystal
		sin, cos := math.Sincos(angle)
		crystal(c, vec{x + cos*far, 3, z + sin*far}, vec{cos * lean, -1, sin * lean}, tall, (2.2+random.Float64()*1.8)*size)
	}
}

// crystal builds a column with six sides and a tip.
func crystal(c *p5go.Canvas, foot, along vec, tall, r float64) {
	along = unit(along)
	side := unit(vec{-along.y, along.x, 0})
	other := cross(along, side)
	at := func(i int, up, r float64) vec {
		sin, cos := math.Sincos(float64(i) * math.Pi / 3)
		out := add(scale(side, cos), scale(other, sin))
		return add(add(foot, scale(along, up)), scale(out, r))
	}
	middle, tip := at(0, tall*0.4, 0), at(0, tall, 0)
	for i := 0; i < 6; i++ {
		a, b := at(i, -4, r*0.75), at(i+1, -4, r*0.75)
		d, e := at(i, tall*0.78, r), at(i+1, tall*0.78, r)
		triangle(c, middle, a, b, e)
		triangle(c, middle, a, e, d)
		triangle(c, middle, d, e, tip)
	}
}

// block builds a box around a point, turned around the vertical axis.
func block(c *p5go.Canvas, p, size vec, turn float64) {
	sin, cos := math.Sincos(turn)
	at := func(x, y, z float64) vec {
		x, z = x*size.x, z*size.z
		return vec{p.x + x*cos + z*sin, p.y + y*size.y/2, p.z + z*cos - x*sin}
	}
	solid(c, [8]vec{at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)})
}

// solid draws the six sides of a body with eight corners.
func solid(c *p5go.Canvas, p [8]vec) {
	var middle vec
	for _, q := range p {
		middle = add(middle, scale(q, 1.0/8))
	}
	for _, s := range [][4]int{{0, 1, 2, 3}, {4, 5, 6, 7}, {0, 1, 5, 4}, {3, 2, 6, 7}, {0, 3, 7, 4}, {1, 2, 6, 5}} {
		triangle(c, middle, p[s[0]], p[s[1]], p[s[2]])
		triangle(c, middle, p[s[0]], p[s[2]], p[s[3]])
	}
}

// triangle draws one side of a body. It faces away from the middle.
func triangle(c *p5go.Canvas, middle, a, b, d vec) {
	n := unit(cross(sub(b, a), sub(d, a)))
	if dot(n, sub(a, middle)) < 0 {
		n = scale(n, -1)
	}
	p5.Call("normal", n.x, n.y, n.z)
	for _, p := range []vec{a, b, d} {
		c.Vertex(p.x, p.y, p.z)
	}
}

// buildLights makes the points of every light: small squares that carry their
// random numbers as their color.
func buildLights(c *p5go.Canvas) js.Value {
	return bake(func() {
		c.BeginShape(p5go.TRIANGLES)
		for i := 0; i < 170; i++ {
			c.Fill(rand.Float64()*255, rand.Float64()*255, rand.Float64()*255)
			for behind := 0.0; behind < tail; behind++ {
				for _, p := range [][2]float64{{-1, -1}, {1, -1}, {1, 1}, {-1, -1}, {1, 1}, {-1, 1}} {
					c.Vertex(p[0], p[1], behind)
				}
			}
		}
		c.EndShape()
	})
}

// The shaders below run on the graphics card. Each function runs only once and
// describes the calculation, which p5go translates for the graphics card. The
// functions inside UniformFloat and the like are called again for every frame.

// vector is a uniform for a direction or a place.
func vector(b *p5go.ShaderBuilder, read func() vec) *p5go.Expr {
	return b.UniformVec3(func() (x, y, z float64) { v := read(); return v.x, v.y, v.z })
}

// clock is the time in seconds.
func (s *scene) clock(b *p5go.ShaderBuilder) *p5go.Expr {
	return b.UniformFloat(func() float64 { return s.time })
}

// columnNow is the column of water: its place in x and y, its height in z.
func (s *scene) columnNow(b *p5go.ShaderBuilder) *p5go.Expr {
	return vector(b, func() vec { return vec{s.column.x, s.column.z, s.column.height} })
}

// toEye returns the direction from a place to the camera, and how far it is.
func (s *scene) toEye(b *p5go.ShaderBuilder, place *p5go.Expr) (direction, far *p5go.Expr) {
	away := vector(b, func() vec { return s.view.eye }).Sub(place)
	return away.Normalize(), away.Length()
}

// clouds adds noise of different sizes, which looks like clouds.
func clouds(b *p5go.ShaderBuilder, p *p5go.Expr) *p5go.Expr {
	return b.Noise(p).Mul(0.5).Add(
		b.Noise(p.Mul(2.1).Add(7)).Mul(0.27),
		b.Noise(p.Mul(4.3).Add(3)).Mul(0.15),
		b.Noise(p.Mul(8.7)).Mul(0.08))
}

// skyLook colors every pixel of the background. It stretches a rectangle over
// the whole canvas, behind everything else.
func (s *scene) skyLook(b *p5go.ShaderBuilder) {
	time := s.clock(b)
	flip := b.UniformFloat(func() float64 { return s.flip })
	right := vector(b, func() vec { return s.view.right })
	down := vector(b, func() vec { return s.view.down })
	back := vector(b, func() vec { return s.view.back })
	screen := b.Position().XY().Mul(2).Sub(1)
	b.SetClipPosition(b.Vec(screen, 1, 1))

	// The line of sight through this pixel. The lake shows the sky upside down.
	ray := right.Mul(screen.X(), 0.9238).Sub(down.Mul(screen.Y(), flip, 0.5774), back).Normalize()
	ray = ray.Mul(b.Vec(1, flip, 1))
	up, side := ray.Y().Neg(), ray.X().Atan2(ray.Z().Neg())
	color := b.Vec(0.42, 0.30, 0.50).Mix(b.Vec(0.13, 0.16, 0.42), up.Smoothstep(0, 0.24))
	color = color.Mix(b.Vec(0.03, 0.04, 0.17), up.Smoothstep(0.16, 0.62))
	color = color.Add(b.Vec(0.60, 0.28, 0.30).Mul(up.Mul(-15).Exp(), 0.55))

	// Stars, one at most in each cell of a grid.
	grid := b.Vec(side, up).Mul(75)
	cell := grid.Floor()
	middle := b.Vec(b.Random(cell), b.Random(cell.Add(5))).Mul(0.6).Add(0.2)
	star := grid.Fract().Distance(middle).Smoothstep(0.16, 0)
	twinkle := time.Mul(2).Add(cell.X().Mul(7)).Sin().Mul(0.5).Add(0.5)
	color = color.Add(star.Mul(b.Random(cell.Add(9)).Step(0.86), twinkle, up.Smoothstep(0.08, 0.4)))

	// Curtains of light.
	for n := 0.0; n < 3; n++ {
		sway := b.Noise(b.Vec(side.Mul(2.4).Add(time.Mul(0.07)), time.Mul(0.05).Add(n*5)))
		fold := side.Mul(2.6+n).Add(n*2, sway.Mul(1.3))
		foot := fold.Mul(1.7).Sin().Mul(0.07).Add(0.20 + n*0.09)
		high := up.Sub(foot) // above the foot of the curtain
		curtain := high.Smoothstep(0, 0.03).Mul(high.Mul(-5.5).Exp())
		curtain = curtain.Mul(b.Noise(b.Vec(fold.Mul(11), time.Mul(0.25).Add(n))).Mul(0.65).Add(0.35))
		curtain = curtain.Mul(b.Noise(b.Vec(side.Mul(1.6).Sub(time.Mul(0.03)), n*9)).Smoothstep(0.25, 0.75))
		glow := b.Vec(0.12, 0.85, 0.70).Mix(b.Vec(0.62, 0.32, 1), high.Mul(3.4).Clamp(0, 1))
		color = color.Add(glow.Mul(curtain, 0.75))
	}

	// The moon with its halo.
	near := ray.Dot(b.Vec(0.30, -0.30, -1).Normalize()).Max(0)
	disk := near.Smoothstep(0.99640, 0.99670)
	marks := clouds(b, ray.XY().Mul(26).Add(4))
	color = color.Mix(b.Vec(1, 0.95, 0.84).Mul(marks.Mul(0.42).Add(0.72)), disk)
	halo := near.Pow(260).Mul(0.45).Add(near.Pow(22).Mul(0.16))
	color = color.Add(b.Vec(0.65, 0.62, 0.85).Mul(halo, disk.Neg().Add(1)))

	mist := clouds(b, b.Vec(side.Mul(3).Add(time.Mul(0.012)), up.Mul(15))).Smoothstep(0.46, 0.8)
	mist = mist.Mul(up.Smoothstep(0, 0.08), up.Smoothstep(0.36, 0.1), disk.Mul(-0.36).Add(0.6))
	color = color.Mix(b.Vec(0.50, 0.40, 0.62), mist)

	// Three rows of mountains.
	for n := 0.0; n < 3; n++ {
		ridge := clouds(b, b.Vec(side.Mul(3+n*1.6).Add(n*13), n))
		top := ridge.Mul(0.10).Add(0.073 - n*0.033)
		rock := b.Vec(0.27, 0.23, 0.45).Mix(b.Vec(0.10, 0.10, 0.25), n*0.5)
		rock = b.Vec(0.42, 0.34, 0.55).Mix(rock, up.Smoothstep(-0.02, 0.10))
		color = color.Mix(rock, up.Sub(top).Smoothstep(0.003, -0.003))
	}
	b.SetColor(color)
}

// stoneLook draws the ruins and the crystals.
func (s *scene) stoneLook(b *p5go.ShaderBuilder) {
	position, paint, time, column := b.Position(), b.FillColor(), s.clock(b), s.columnNow(b)
	normal := b.Normal().Normalize()
	toEye, _ := s.toEye(b, position)
	b.Discard(position.Y().Greater(0.6)) // below the water

	rough := b.Noise(position.Mul(0.16)).Mul(0.6).Add(b.Noise(position.Mul(0.6)).Mul(0.4))
	moon := b.Vec(0.30, -0.42, -0.72).Normalize()
	edge := normal.Dot(toEye).Abs().Neg().Add(1).Pow(3)
	// The column of water is a lamp, too.
	away := b.Vec(column.X(), -20, column.Y()).Sub(position)
	lamp := normal.Dot(away.Normalize()).Mul(0.6).Add(0.4).Max(0).
		Mul(column.Z(), 2600).Div(away.Dot(away).Add(900))

	stone := paint.RGB().Mul(rough.Mul(0.75).Add(0.55))
	moss := b.Noise(position.Mul(0.07).Add(9)).Smoothstep(0.45, 0.75)
	stone = stone.Mix(b.Vec(0.16, 0.32, 0.27), moss.Mul(0.6))
	fromLake := position.Y().Mul(0.045).Exp()
	light := b.Vec(0.26, 0.26, 0.46).Add(b.Vec(0.95, 0.90, 1).Mul(normal.Dot(moon).Max(0)))
	stone = stone.Mul(light.Add(b.Vec(0.10, 0.62, 0.66).Mul(fromLake, 0.9)))
	stone = stone.Add(b.Vec(0.55, 0.52, 0.80).Mul(edge, normal.Y().Mul(-0.5).Add(0.6).Max(0), 0.55))
	stone = stone.Mul(position.Y().Smoothstep(0, -5).Mul(0.45).Add(0.55))

	// The light of a crystal seems to come from the inside.
	inside := b.Noise(position.Mul(0.13).Add(b.Vec(0, time.Mul(0.25), 0)))
	glint := toEye.Neg().Reflect(normal).Dot(moon).Max(0).Pow(18)
	crystal := paint.RGB().Mul(inside.Mul(inside, 0.75).Add(0.26, position.Y().Mul(0.05).Exp().Mul(0.55)))
	crystal = crystal.Add(paint.RGB().Add(0.35).Mul(edge, 0.85), b.Vec(1, 0.95, 1).Mul(glint, 1.3))
	crystal = crystal.Mul(time.Mul(1.4).Add(paint.X().Mul(20)).Sin().Mul(0.08).Add(0.92))

	lit := paint.W().Greater(0.9).If(stone, crystal)
	lit = lit.Add(b.Vec(0.30, 0.80, 0.95).Mul(lamp, 0.5))
	haze := b.CameraPosition().Length().Sub(160).Max(0).Mul(-0.0021).Exp()
	b.SetColor(b.Vec(0.33, 0.28, 0.48).Mix(lit, haze))
}

// waterLook bends the mirrored picture with the slope of the waves.
func (s *scene) waterLook(b *p5go.ShaderBuilder) {
	mirror := b.UniformTexture(func() any { return s.mirror })
	size := b.UniformVec2(func() (x, y float64) { return width * s.density, height * s.density })
	time, column, p := s.clock(b), s.columnNow(b), b.Position().XZ()
	toEye, far := s.toEye(b, b.Position())

	ripples := func(at *p5go.Expr, other float64) *p5go.Expr {
		return b.Vec(b.Noise(at), b.Noise(at.Add(other))).Sub(0.5)
	}
	large := ripples(p.Mul(0.050).Add(b.Vec(0.30, 0.12).Mul(time)), 31)
	small := ripples(p.Swizzle("yx").Mul(0.13).Add(b.Vec(-0.25, 0.3).Mul(time)), 17)
	slope := large.Mul(0.7).Add(small.Mul(0.45)).Div(far.Mul(0.006).Add(1)) // calm far away
	crest := b.Vec(0, 0).X()
	for i := range s.rings {
		ring := b.UniformVec3(func() (x, z, age float64) { r := s.rings[i]; return r.x, r.z, r.age })
		away, age := p.Sub(ring.XY()), ring.Z()
		d := away.Length().Add(0.001)
		front := d.Sub(age.Mul(46))
		wave := front.Mul(0.42).Sin().Mul(front.Mul(front, -0.0030).Exp(), age.Mul(-0.75).Exp(), age.Step(0))
		slope = slope.Add(away.Div(d).Mul(wave, 0.95))
		crest = crest.Add(wave.Max(0))
	}
	pull := p.Sub(column.XY()) // the lake shakes around the column
	near := pull.Length().Add(0.001)
	shake := near.Mul(0.55).Sub(time.Mul(9)).Sin().Mul(near.Mul(-0.028).Exp(), column.Z(), 0.55)
	slope = slope.Add(pull.Div(near).Mul(shake))

	at := b.PixelPosition().Div(size)
	at = b.Vec(at.X(), at.Y().Neg().Add(1)).Add(slope.Mul(b.Vec(0.07, 0.10)))
	mirrored := mirror.At(at).RGB()
	normal := b.Vec(slope.X(), -2.4, slope.Y()).Normalize()
	edge := normal.Dot(toEye).Max(0).Neg().Add(1).Pow(3).Mul(0.90).Add(0.10)
	// Light in the deep, in slow clouds.
	deep := b.Noise(p.Mul(0.018).Add(time.Mul(0.05))).Mul(b.Noise(p.Mul(0.043).Sub(time.Mul(0.06))))
	below := b.Vec(0.015, 0.05, 0.13).Mix(b.Vec(0.03, 0.42, 0.50), deep.Mul(1.5))
	below = below.Add(b.Vec(0.10, 0.60, 0.75).Mul(near.Mul(-0.022).Exp(), column.Z(), 0.9))
	lit := below.Mix(mirrored, edge.Mul(0.95).Add(0.12).Clamp(0, 1))
	lit = lit.Add(b.Vec(0.55, 0.95, 1).Mul(crest, 0.20))
	glint := toEye.Neg().Reflect(normal).Dot(b.Vec(0.30, -0.30, -1).Normalize()).Max(0).Pow(220)
	lit = lit.Add(b.Vec(0.8, 0.8, 1).Mul(glint, 0.8))
	b.SetColor(b.Vec(0.44, 0.35, 0.56).Mix(lit, far.Sub(260).Max(0).Mul(-0.0012).Exp()))
}

// streamLook pulls a flat tube up into a twisting column of water.
func (s *scene) streamLook(b *p5go.ShaderBuilder) {
	time, column := s.clock(b), s.columnNow(b)
	grown := column.Z()
	up := b.PerVertex(b.Position().Y().Neg().Add(0.5))
	around := b.PerVertex(b.Position().Z().Atan2(b.Position().X()))
	r := up.Mul(-9).Exp().Mul(24).Add(5, up.Pow(3).Mul(13))
	r = r.Add(around.Mul(3).Add(up.Mul(15)).Sub(time.Mul(5)).Sin().Mul(1.8))
	r = r.Add(around.Mul(5).Sub(up.Mul(22)).Add(time.Mul(7)).Sin())
	r = r.Mul(grown.Mul(0.65).Add(0.35))
	angle := around.Add(up.Mul(2))
	bend := up.Mul(4).Add(time.Mul(1.3)).Sin().Mul(up, 5)
	place := b.PerVertex(b.Vec(
		angle.Cos().Mul(r).Add(column.X(), bend),
		up.Mul(grown, -118).Add(0.5),
		angle.Sin().Mul(r).Add(column.Y())))
	b.SetPosition(place)
	tilt := up.Mul(15).Sub(time.Mul(5)).Add(around.Mul(3)).Cos().Mul(0.35)
	normal := b.PerVertex(b.Vec(angle.Cos(), tilt, angle.Sin()).Normalize()).Normalize()

	toEye, _ := s.toEye(b, place)
	edge := normal.Dot(toEye).Abs().Neg().Add(1).Pow(2)
	twist := up.Mul(11).Sub(time.Mul(3)).Sin().Mul(2)
	stream := around.Mul(5).Add(up.Mul(34)).Sub(time.Mul(8)).Add(twist).Sin().Mul(0.5).Add(0.5)
	lit := b.Vec(0.035, 0.147, 0.1925).Add(b.Vec(0.35, 0.90, 1).Mul(edge, 0.75), b.Vec(0.85, 1, 1).Mul(stream.Pow(5), 0.38))
	lit = lit.Add(b.Vec(0.75, 0.55, 1).Mul(edge, up, 0.5))
	b.SetColor(lit.Mul(up.Smoothstep(1, 0.72), grown.Mul(1.6).Min(1)))
}

// lightsLook moves the lights and draws them as soft disks. A corner keeps three
// random numbers as its color, and its place in the tail of the light as z.
func (s *scene) lightsLook(b *p5go.ShaderBuilder) {
	column, seed := s.columnNow(b), b.FillColor()
	mouse := vector(b, func() vec { return s.mouse })
	corner, tail := b.Position().XY(), b.Position().Z()
	t := s.clock(b).Sub(tail.Mul(0.055))
	x, y, z := seed.X(), seed.Y(), seed.Z()

	// On its own, a light rises from the water and drifts.
	life := x.Mul(7).Add(t.Mul(y.Mul(0.03).Add(0.028))).Fract()
	place := b.Vec(
		x.Sub(0.5).Mul(330).Add(t.Mul(0.7).Add(z.Mul(40)).Sin().Mul(14), t.Mul(1.9).Add(y.Mul(30)).Sin().Mul(6)),
		life.Mul(z.Mul(-70).Sub(45)).Add(2),
		y.Mul(-330).Add(95, t.Mul(0.6).Add(x.Mul(50)).Cos().Mul(12)))
	// It comes when the mouse is near.
	toMouse := b.Vec(mouse.X(), z.Mul(-26).Sub(16), mouse.Y()).Sub(place)
	near := toMouse.XZ().Dot(toMouse.XZ()).Mul(-0.00016).Exp()
	place = place.Add(toMouse.Mul(mouse.Z(), near, 0.72))
	// The column catches all of them.
	climb := z.Add(t.Mul(y.Mul(0.08).Add(0.10))).Fract()
	angle := x.Mul(6.28).Add(t.Mul(y.Add(1.9)), climb.Mul(5))
	r := y.Mul(climb.Add(0.35), 44).Add(14)
	spiral := b.Vec(angle.Cos().Mul(r).Add(column.X()), climb.Mul(-165), angle.Sin().Mul(r).Add(column.Y()))
	caught := column.Z().Mul(1.5).Sub(y.Mul(0.5)).Smoothstep(0, 1)
	place = place.Mix(spiral, caught)

	fade := tail.Div(-9).Add(1)
	size := y.Mul(3).Add(1.5).Mul(fade.Mul(0.65).Add(0.35))
	b.SetCameraPosition(b.ToCamera(place).Add(b.Vec(corner.Mul(size), 0))) // it always faces the camera

	warm := b.Vec(1, 0.55, 0.85).Mix(b.Vec(1, 0.85, 0.50), z.Step(0.75))
	color := b.Vec(0.35, 0.95, 0.90).Mix(warm, z.Step(0.45))
	phase := life.Mix(climb, caught)
	color = b.PerVertex(color.Mul(fade, fade, phase.Smoothstep(0, 0.12), phase.Smoothstep(1, 0.75)))
	d := corner.Length().Neg().Add(1).Max(0)
	b.SetColor(color.Mul(d.Mul(d, 0.75).Add(d.Smoothstep(0.62, 0.95))).Add(d.Smoothstep(0.72, 1).Mul(color.Y())))
}

// p5 is p5's own object, for everything that p5go does not wrap.
var p5 js.Value

// keepP5 stores p5's own object when the sketch starts.
func keepP5() {
	js.Global().Get("p5").Get("prototype").Call("registerMethod", "init",
		js.FuncOf(func(this js.Value, _ []js.Value) any {
			p5 = this
			return nil
		}))
}

// bake turns everything that draw paints into one model.
func bake(draw func()) js.Value {
	callback := js.FuncOf(func(js.Value, []js.Value) any {
		draw()
		return nil
	})
	defer callback.Release()
	return p5.Call("buildGeometry", callback)
}

// onCanvas reports whether a point is on the canvas. p5 reports the mouse
// anywhere on the page.
func onCanvas(x, y float64) bool {
	return x >= 0 && y >= 0 && x <= width && y <= height
}

// smooth goes from 0 to 1 while v goes from one edge to the other.
func smooth(from, to, v float64) float64 {
	v = math.Max(0, math.Min((v-from)/(to-from), 1))
	return v * v * (3 - 2*v)
}

func add(a, b vec) vec            { return vec{a.x + b.x, a.y + b.y, a.z + b.z} }
func sub(a, b vec) vec            { return vec{a.x - b.x, a.y - b.y, a.z - b.z} }
func scale(a vec, by float64) vec { return vec{a.x * by, a.y * by, a.z * by} }
func dot(a, b vec) float64        { return a.x*b.x + a.y*b.y + a.z*b.z }
func cross(a, b vec) vec {
	return vec{a.y*b.z - a.z*b.y, a.z*b.x - a.x*b.z, a.x*b.y - a.y*b.x}
}

func unit(a vec) vec { return scale(a, 1/(math.Sqrt(dot(a, a))+1e-9)) }
