package main

import (
	"fmt"
	"math"
	"math/rand"
	"syscall/js"

	"github.com/ryomak/p5go"
)

const (
	width, height = 640, 400
	radius        = 100.0 // of the round window
	flightFrames  = 270.0 // how long the pieces are in the air
	pictureSize   = 1024
)

// rings holds the distance from the middle and the number of panes of each
// ring. Change them to get another pattern.
var rings = []struct {
	distance float64
	count    int
}{{0, 1}, {0.15, 6}, {0.30, 12}, {0.44, 24}, {0.55, 12}, {0.64, 24}, {0.75, 12}, {0.80, 24}, {0.93, 48}}

// The colors of a picture, from the middle outward.
var palettes = [][]string{
	{"#17337f", "#1f4fae", "#13296b", "#2f8fd6", "#e0b040", "#2a4cc0", "#53c4e8", "#7a4fd0", "#1c3f9a"},
	{"#c8402c", "#e8742c", "#a82440", "#f2b03c", "#d83a5c", "#f08a34", "#ffe08a", "#b02a6a", "#8a1f4c"},
	{"#0f5c50", "#1c8a5c", "#0e4a5a", "#7cc04a", "#e8c050", "#1f9a7a", "#c4e070", "#2a7ab0", "#125a52"},
}

// scene is everything that carries over from one frame to the next.
type scene struct {
	time     float64 // in seconds
	pictures []js.Value
	// The window shows the current picture and, after a click, flies to the next.
	current, next int
	flight        float64    // from 0, before the flight, to 1, after it
	origin        [2]float64 // the place of the click on the window
	touch         [2]float64 // the place under the mouse
	touching      float64    // how strong the light under the mouse is, from 0 to 1
	spin, tilt    float64    // angles of the camera

	pieces, dust                                                 js.Value // models
	glassShader, towerShader, goldShader, beamShader, dustShader *p5go.Shader

	size [3]float64 // of the shape that is drawn next, for sized
}

func main() {
	keepP5()
	s := scene{tilt: 0.62}
	p5go.Run("#canvas-detail",
		p5go.Setup(s.setup),
		p5go.MousePressed(func(c *p5go.Canvas, m p5go.MouseEvent) {
			if onCanvas(m.X, m.Y) && s.flight == 0 {
				s.next = (s.current + 1) % len(s.pictures)
				s.flight, s.origin = 0.001, s.touch
			}
		}),
		p5go.Draw(func(c *p5go.Canvas) {
			s.time = float64(c.FrameCount()) / 60
			s.fly()
			c.Background(3, 4, 12)
			s.moveCamera(c)
			s.draw(c)
		}),
	)
	select {}
}

func (s *scene) setup(c *p5go.Canvas) {
	// Phones with very dense screens would compute more pixels than anyone sees.
	p5.Call("pixelDensity", math.Min(p5.Call("pixelDensity").Float(), 2))
	c.CreateCanvas(width, height, p5go.WEBGL)
	c.Perspective(math.Pi/3, float64(width)/height, 10, 2000)
	c.NoStroke()

	panes := cutGlass()
	for i := range palettes {
		s.pictures = append(s.pictures, paintPicture(panes, i))
	}
	s.pieces, s.dust = buildPieces(c, panes), buildDust(c)
	s.buildShaders(c)
}

// fly moves the flight on. At its end, the next picture is the current one.
func (s *scene) fly() {
	if s.flight == 0 {
		return
	}
	if s.flight += 1 / flightFrames; s.flight >= 1 {
		s.flight, s.current = 0, s.next
	}
}

// storm goes from 0 up to 1 and back to 0 during a flight.
func (s *scene) storm() float64 { return math.Sin(math.Pi * s.flight) }

// moveCamera lets the view swing slowly and lean toward the mouse.
func (s *scene) moveCamera(c *p5go.Canvas) {
	mouseX, mouseY := c.MouseX()/width*2-1, c.MouseY()/height*2-1
	inside := math.Abs(mouseX) < 1 && math.Abs(mouseY) < 1 && c.MouseX()+c.MouseY() > 0
	lean, high := 0.0, 0.62
	if inside {
		lean, high = mouseX*0.35, 0.62+mouseY*0.14
	}
	storm := s.storm()
	s.spin += (math.Sin(s.time*0.2)*0.45 + lean - s.spin) * 0.05
	s.tilt += (high - storm*0.42 - s.tilt) * 0.05
	distance := 222 + storm*70
	look := vec{0, 8 - storm*62, 0}
	eye := vec{
		math.Sin(s.spin) * math.Cos(s.tilt) * distance,
		look.y - math.Sin(s.tilt)*distance,
		math.Cos(s.spin) * math.Cos(s.tilt) * distance,
	}
	c.Camera(eye.x, eye.y, eye.z, look.x, look.y, look.z, 0, 1, 0)

	if inside {
		s.touch = onWindow(eye, look, mouseX, mouseY)
		s.touching += (1 - s.touching) * 0.1
	} else {
		s.touching *= 0.9
	}
}

// onWindow follows the line of sight through the mouse to the round window.
func onWindow(eye, look vec, mouseX, mouseY float64) [2]float64 {
	back := unit(vec{eye.x - look.x, eye.y - look.y, eye.z - look.z})
	right := unit(vec{back.z, 0, -back.x})
	down := vec{back.y * right.z, back.z*right.x - back.x*right.z, -back.y * right.x}
	const wide = 0.5774 // tan(30°), half of the opening angle
	x, y := mouseX*wide*width/height, mouseY*wide
	ray := vec{right.x*x + down.x*y - back.x, down.y*y - back.y, right.z*x + down.z*y - back.z}
	if ray.y < 0.01 {
		return [2]float64{9, 9} // the sky
	}
	far := -eye.y / ray.y
	return [2]float64{(eye.x + ray.x*far) / radius, (eye.z + ray.z*far) / radius}
}

func (s *scene) draw(c *p5go.Canvas) {
	s.size = [3]float64{radius + 3, 600, radius + 3}
	c.Shader(s.towerShader)
	drawTube(c, 303, radius+3, 600)
	c.Shader(s.goldShader)
	c.Push()
	c.RotateX(math.Pi / 2)
	c.Torus(radius+2, 3, 96, 12)
	c.Pop()
	c.Shader(s.glassShader)
	p5.Call("model", s.pieces)

	// Light only ever adds to what is behind it, and hides nothing.
	c.BlendMode(p5go.ADD)
	gl := p5.Get("drawingContext")
	gl.Call("depthMask", false)
	for _, size := range []float64{0.35, 0.55, 0.75, 0.95} {
		s.size = [3]float64{radius * size, 170, radius * size}
		c.Shader(s.beamShader)
		drawTube(c, -85, radius*size, 170)
	}
	c.Shader(s.dustShader)
	p5.Call("model", s.dust)
	gl.Call("depthMask", true)
	c.BlendMode(p5go.BLEND)
}

// drawTube draws a cylinder without its two ends.
func drawTube(c *p5go.Canvas, y, radius, height float64) {
	c.Push()
	c.Translate(0, y)
	p5.Call("cylinder", radius, height, 72, 1, false, false)
	c.Pop()
}

// A pane is one piece of glass. The window lies flat and reaches from -1 to 1.
type pane struct {
	corners [][2]float64
	ring, n int // its ring, counted from the middle, and its number in the ring
}

// cutGlass gives every pane the area that is closer to its middle than to any
// other middle. This is called a Voronoi diagram.
func cutGlass() []pane {
	var panes []pane
	var middles [][2]float64
	for i, ring := range rings {
		for n := 0; n < ring.count; n++ {
			sin, cos := math.Sincos((float64(n) + float64(i%2)/2) / float64(ring.count) * 2 * math.Pi)
			middles = append(middles, [2]float64{cos * ring.distance, sin * ring.distance})
			panes = append(panes, pane{ring: i, n: n})
		}
	}
	for i, m := range middles {
		var area [][2]float64
		for a := 0; a < 96; a++ { // start with the whole window
			sin, cos := math.Sincos(float64(a) / 96 * 2 * math.Pi)
			area = append(area, [2]float64{cos, sin})
		}
		for j, other := range middles {
			if i != j {
				area = cutOff(area, m, other)
			}
		}
		panes[i].corners = area
	}
	return panes
}

// cutOff keeps the part of an area that is closer to a than to b.
func cutOff(area [][2]float64, a, b [2]float64) [][2]float64 {
	side := func(p [2]float64) float64 {
		return (p[0]-(a[0]+b[0])/2)*(b[0]-a[0]) + (p[1]-(a[1]+b[1])/2)*(b[1]-a[1])
	}
	var kept [][2]float64
	for i, p := range area {
		q := area[(i+1)%len(area)]
		from, to := side(p), side(q)
		if from <= 0 {
			kept = append(kept, p)
		}
		if from*to < 0 {
			v := from / (from - to)
			kept = append(kept, [2]float64{p[0] + (q[0]-p[0])*v, p[1] + (q[1]-p[1])*v})
		}
	}
	return kept
}

// center returns the average of the corners.
func center(area [][2]float64) [2]float64 {
	var m [2]float64
	for _, p := range area {
		m[0] += p[0] / float64(len(area))
		m[1] += p[1] / float64(len(area))
	}
	return m
}

// buildPieces breaks every pane into triangles.
func buildPieces(c *p5go.Canvas, panes []pane) js.Value {
	return bake(func() {
		c.BeginShape(p5go.TRIANGLES)
		for _, p := range panes {
			middle := center(p.corners)
			for i, a := range p.corners {
				b := p.corners[(i+1)%len(p.corners)]
				m := center([][2]float64{a, b, middle})
				c.Fill((m[0]+1)*127.5, (m[1]+1)*127.5, rand.Float64()*255)
				for _, corner := range [][2]float64{a, b, middle} {
					c.Vertex(corner[0]*radius, 0, corner[1]*radius)
				}
			}
		}
		c.EndShape()
	})
}

// buildDust makes small squares. The program gives each of them its place.
func buildDust(c *p5go.Canvas) js.Value {
	return bake(func() {
		c.BeginShape(p5go.TRIANGLES)
		for i := 0; i < 260; i++ {
			c.Fill(rand.Float64()*255, rand.Float64()*255, rand.Float64()*255)
			for _, p := range [][2]float64{{-1, -1}, {1, -1}, {1, 1}, {-1, -1}, {1, 1}, {-1, 1}} {
				c.Vertex(p[0], p[1], 0)
			}
		}
		c.EndShape()
	})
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

// paintPicture paints a window on a hidden canvas.
func paintPicture(panes []pane, number int) js.Value {
	g := p5.Call("createGraphics", pictureSize, pictureSize)
	g.Call("pixelDensity", 1)
	ctx := g.Get("drawingContext")
	ctx.Call("translate", pictureSize/2, pictureSize/2)
	ctx.Call("scale", pictureSize/2, pictureSize/2)
	ctx.Set("lineJoin", "round")

	colors := palettes[number]
	paintPanes(ctx, panes, colors)
	paintMedallions(ctx, colors)

	circle(ctx, 0, 0, 0.42)
	pour(ctx, colors[0], 0, 0, 0.42)
	ctx.Call("save")
	circle(ctx, 0, 0, 0.42)
	ctx.Call("clip")
	[]func(js.Value){paintNight, paintDay, paintForest}[number](ctx)
	ctx.Call("restore")

	paintGoldenRings(ctx)
	return g.Call("get")
}

func paintPanes(ctx js.Value, panes []pane, colors []string) {
	for _, p := range panes {
		color := colors[p.ring]
		if p.ring > 2 && p.n%2 == 1 {
			color = colors[(p.ring+4)%len(colors)]
		}
		m := center(p.corners)
		ctx.Call("beginPath")
		for _, corner := range p.corners {
			ctx.Call("lineTo", corner[0], corner[1])
		}
		ctx.Call("closePath")
		pour(ctx, color, m[0], m[1], 0.13)
	}
}

// paintMedallions paints a ring of small round windows with a star in each.
func paintMedallions(ctx js.Value, colors []string) {
	for i := 0; i < 12; i++ {
		angle := float64(i) / 12 * 2 * math.Pi
		sin, cos := math.Sincos(angle)
		x, y := cos*0.79, sin*0.79
		circle(ctx, x, y, 0.105)
		pour(ctx, colors[4], x, y, 0.12)
		circle(ctx, x, y, 0.082)
		pour(ctx, colors[0], x, y, 0.09)
		star(ctx, x, y, 0.070, 0.026, 4+i%2*4, angle)
		pour(ctx, colors[6], x, y, 0.07)
	}
}

func paintGoldenRings(ctx js.Value) {
	lines := []struct {
		color string
		wide  float64
	}{{"#07060c", 0.030}, {"#b98a3a", 0.017}, {"#ffe3a0", 0.005}}
	for _, r := range []float64{0.42, 0.665, 0.985} {
		for _, line := range lines {
			circle(ctx, 0, 0, r)
			ctx.Set("strokeStyle", line.color)
			ctx.Set("lineWidth", line.wide)
			ctx.Call("stroke")
		}
	}
}

// paintNight paints a crescent moon and stars above the sea.
func paintNight(ctx js.Value) {
	for i := 6.0; i > 0; i-- { // rings of light around the moon
		circle(ctx, 0.04, -0.09, i*0.085)
		pour(ctx, []string{"#4a7fe0", "#2c5cc8", "#2148a8", "#1a3a90", "#142e78", "#102464"}[int(i)-1], 0.04, -0.09, i*0.085)
	}
	ctx.Call("beginPath")
	ctx.Call("arc", 0.04, -0.09, 0.17, 0.75, 4.9)
	ctx.Call("arc", 0.105, -0.125, 0.135, 4.55, 1.1, true)
	ctx.Call("closePath")
	pour(ctx, "#ffe59a", -0.05, -0.08, 0.22)
	for _, s := range [][3]float64{{0.17, -0.16, 0.055}, {-0.23, -0.21, 0.04}, {0.26, 0.0, 0.035}, {-0.28, 0.01, 0.03}, {0.13, -0.32, 0.03}, {-0.09, -0.34, 0.035}} {
		star(ctx, s[0], s[1], s[2], s[2]*0.38, 5, 0)
		pour(ctx, "#fff3c4", s[0], s[1], s[2])
	}
	for i := 0; i < 4; i++ { // waves
		y := 0.12 + float64(i)*0.075
		ctx.Call("beginPath")
		ctx.Call("moveTo", -0.5, 0.5)
		ctx.Call("lineTo", -0.5, y)
		for x := -0.5; x < 0.5; x += 0.16 {
			shift := float64(i%2) * 0.08
			ctx.Call("quadraticCurveTo", x+0.05-shift, y-0.085, x+0.10-shift, y-0.01)
			ctx.Call("quadraticCurveTo", x+0.12-shift, y+0.02, x+0.16-shift, y)
		}
		ctx.Call("lineTo", 0.5, 0.5)
		ctx.Call("closePath")
		pour(ctx, []string{"#6fd0ee", "#2f8fd6", "#1d5fb8", "#143c8c"}[i], 0, y, 0.4)
	}
}

// paintDay paints the sun with birds.
func paintDay(ctx js.Value) {
	paintRays(ctx, 16, 0.45, 0.09, "#d8402c", "#f08a2c")
	star(ctx, 0, 0, 0.30, 0.19, 16, 0)
	pour(ctx, "#ffb52e", 0, 0, 0.3)
	star(ctx, 0, 0, 0.215, 0.165, 16, math.Pi/16)
	pour(ctx, "#ffd75a", 0, 0, 0.22)
	circle(ctx, 0, 0, 0.145)
	pour(ctx, "#fff0b0", 0, 0, 0.2)
	for _, b := range [][3]float64{{-0.20, -0.18, 1}, {0.22, -0.10, 0.8}, {-0.05, 0.25, 1.1}, {0.21, 0.21, 0.7}} {
		paintBird(ctx, b[0], b[1], b[2])
	}
}

func paintBird(ctx js.Value, x, y, size float64) {
	ctx.Call("save")
	ctx.Call("translate", x, y)
	ctx.Call("scale", size, size)
	ctx.Call("beginPath")
	ctx.Call("moveTo", -0.13, -0.05)
	ctx.Call("quadraticCurveTo", -0.05, -0.08, 0, 0)
	ctx.Call("quadraticCurveTo", 0.05, -0.10, 0.13, -0.08)
	ctx.Call("quadraticCurveTo", 0.07, -0.02, 0.03, 0.05)
	ctx.Call("quadraticCurveTo", 0, 0.075, -0.03, 0.045)
	ctx.Call("quadraticCurveTo", -0.06, -0.01, -0.13, -0.05)
	ctx.Call("closePath")
	pour(ctx, "#fff8ec", 0, 0, 0.1)
	ctx.Call("restore")
}

// paintForest paints a tree full of fruit.
func paintForest(ctx js.Value) {
	paintRays(ctx, 12, 0.5, 0.135, "#e8c860", "#8ad0c0")
	ctx.Call("beginPath")
	ctx.Call("ellipse", 0, 0.44, 0.5, 0.19, 0, 0, 7)
	pour(ctx, "#2f9a4c", 0, 0.35, 0.3)
	ctx.Call("beginPath")
	ctx.Call("moveTo", -0.11, 0.33)
	ctx.Call("quadraticCurveTo", -0.025, 0.24, -0.04, 0.05)
	ctx.Call("lineTo", 0.04, 0.05)
	ctx.Call("quadraticCurveTo", 0.025, 0.24, 0.11, 0.33)
	ctx.Call("quadraticCurveTo", 0, 0.27, -0.11, 0.33)
	ctx.Call("closePath")
	pour(ctx, "#8a5230", 0, 0.2, 0.15)
	leaves := []string{"#1f8a50", "#4cb050", "#127a62", "#86c84a"}
	for i, p := range [][3]float64{{-0.19, 0.03, 0.115}, {0.19, 0.03, 0.115}, {-0.23, -0.11, 0.11}, {0.23, -0.11, 0.11}, {-0.12, -0.23, 0.115}, {0.12, -0.23, 0.115}, {0, 0.02, 0.115}, {-0.095, -0.09, 0.115}, {0.095, -0.09, 0.115}, {0, -0.19, 0.105}} {
		circle(ctx, p[0], p[1], p[2])
		pour(ctx, leaves[i%4], p[0]+0.03, p[1]-0.03, p[2]*1.2)
	}
	for _, p := range [][2]float64{{-0.18, 0.0}, {0.17, 0.05}, {-0.24, -0.13}, {0.22, -0.13}, {-0.08, -0.25}, {0.11, -0.22}, {0.01, -0.07}} {
		circle(ctx, p[0], p[1], 0.031)
		pour(ctx, "#ff6a4a", p[0], p[1], 0.035)
	}
}

// paintRays paints triangles around the middle, in two colors by turns.
func paintRays(ctx js.Value, count int, length, halfWidth float64, colors ...string) {
	for i := 0; i < count; i++ {
		ctx.Call("save")
		ctx.Call("rotate", float64(i)*2*math.Pi/float64(count))
		ctx.Call("beginPath")
		ctx.Call("moveTo", 0, 0)
		ctx.Call("lineTo", length, -halfWidth)
		ctx.Call("lineTo", length, halfWidth)
		ctx.Call("closePath")
		pour(ctx, colors[i%2], length-0.25, 0, 0.3)
		ctx.Call("restore")
	}
}

// pour fills a path with glass and puts lead around it.
func pour(ctx js.Value, color string, x, y, size float64) {
	ctx.Set("fillStyle", color)
	ctx.Call("fill")
	ctx.Call("save")
	ctx.Call("clip")
	light := ctx.Call("createRadialGradient", x, y, 0, x, y, size)
	light.Call("addColorStop", 0, "rgba(255,255,255,0.36)")
	light.Call("addColorStop", 0.6, "rgba(255,255,255,0.05)")
	light.Call("addColorStop", 1, "rgba(0,0,20,0.42)")
	ctx.Set("fillStyle", light)
	ctx.Call("fillRect", -1, -1, 2, 2)
	ctx.Call("translate", x, y)
	ctx.Call("rotate", rand.Float64()*math.Pi)
	for i := 0; i < 9; i++ { // streaks from the glassmaker
		ctx.Set("fillStyle", fmt.Sprintf("rgba(255,255,255,%.2f)", rand.Float64()*0.16))
		ctx.Call("fillRect", -size*1.5, (rand.Float64()*2-1)*size, size*3, 0.002+rand.Float64()*0.006)
	}
	ctx.Call("restore")
	ctx.Set("strokeStyle", "#07060c")
	ctx.Set("lineWidth", 0.011)
	ctx.Call("stroke")
}

// circle starts a round path. pour or stroke then paints it.
func circle(ctx js.Value, x, y, r float64) {
	ctx.Call("beginPath")
	ctx.Call("arc", x, y, r, 0, 2*math.Pi)
	ctx.Call("closePath")
}

// star starts a path with the given number of tips.
func star(ctx js.Value, x, y, outer, inner float64, tips int, angle float64) {
	ctx.Call("beginPath")
	for i := 0; i < tips*2; i++ {
		r := []float64{outer, inner}[i%2]
		sin, cos := math.Sincos(angle - math.Pi/2 + float64(i)*math.Pi/float64(tips))
		ctx.Call("lineTo", x+cos*r, y+sin*r)
	}
	ctx.Call("closePath")
}

// The programs below are written in GLSL and run on the graphics card. p5 fills
// in the uniforms: those that start with u by itself, the others from Go.

// The shaders below run on the graphics card. Each function runs only once and
// describes the calculation, which p5go translates for the graphics card. The
// functions inside UniformFloat and the like are called again for every frame.

// buildShaders translates all shaders.
func (s *scene) buildShaders(c *p5go.Canvas) {
	s.glassShader = c.BuildShader(s.glassLook)
	s.towerShader = c.BuildShader(s.towerLook)
	s.goldShader = c.BuildShader(s.goldLook)
	s.beamShader = c.BuildShader(s.beamLook)
	s.dustShader = c.BuildShader(s.dustLook)
}

// clock is the time in seconds.
func (s *scene) clock(b *p5go.ShaderBuilder) *p5go.Expr {
	return b.UniformFloat(func() float64 { return s.time })
}

// window returns the colors of the window at a place, where change goes from 0,
// the current picture, to 1, the next one.
func (s *scene) window(b *p5go.ShaderBuilder, at, change *p5go.Expr) *p5go.Expr {
	before := b.UniformTexture(func() any { return s.pictures[s.current] })
	after := b.UniformTexture(func() any { return s.pictures[s.next] })
	return before.At(at).RGB().Mix(after.At(at).RGB(), change)
}

// change goes from 0 to 1 in the middle of a flight.
func (s *scene) change(b *p5go.ShaderBuilder) *p5go.Expr {
	return b.UniformFloat(func() float64 { return smooth(0.35, 0.65, s.flight) })
}

// glassLook moves and colors the pieces of glass. A piece stores its middle as
// its color, so it can move as a whole. The light comes from below.
func (s *scene) glassLook(b *p5go.ShaderBuilder) {
	time := s.clock(b)
	flight := b.UniformFloat(func() float64 { return s.flight })
	origin := b.UniformVec2(func() (x, y float64) { return s.origin[0], s.origin[1] })
	touch := b.UniformVec2(func() (x, y float64) { return s.touch[0], s.touch[1] })
	touching := b.UniformFloat(func() float64 { return s.touching })

	middle := b.FillColor().XY().Mul(2).Sub(1)
	luck := b.FillColor().Z()
	more := luck.Mul(7.31).Fract()
	place := b.Position().XZ().Div(radius)
	corner := b.Position().Sub(b.Vec(middle.X(), 0, middle.Y()).Mul(radius))

	// Pieces near the click leave first.
	wait := middle.Distance(origin).Mul(0.16).Add(luck.Mul(0.10))
	t := flight.Mul(1.42).Sub(wait).Clamp(0, 1)
	air := t.Mul(math.Pi).Sin().Smoothstep(0, 1)
	way := t.Smoothstep(0, 1)
	landed := t.Step(0.5)

	// The piece tumbles.
	xy := corner.XY().Rotate(way.Mul(2*math.Pi, luck.Mul(4).Floor().Add(1)))
	zy := b.Vec(corner.Z(), xy.Y()).Rotate(way.Mul(2*math.Pi, more.Mul(4).Floor()))
	corner = b.Vec(xy.X(), zy.Y(), zy.X()).Mul(air.Mul(0.25).Add(1))
	// The storm: every piece circles once or twice around the tower and is home
	// again at the end.
	circle := way.Mul(2*math.Pi, more.Step(0.5).Add(1))
	far := middle.Length().Mul(radius).Mix(more.Mul(84).Add(26), air)
	to := middle.Add(1e-4).Normalize().Rotate(circle).Mul(far)
	near := place.Distance(touch).Pow(2).Mul(-22).Exp().Mul(touching, toOne(air))
	up := air.Mul(luck.Mul(128).Add(14)).Add(near.Mul(6))
	b.SetPosition(corner.Add(b.Vec(to.X(), up.Neg(), to.Y())))

	air, near = b.PerVertex(air), b.PerVertex(near)
	glass := s.window(b, place.Mul(0.5).Add(0.5), b.PerVertex(landed))
	// Slow waves of light wander below the window.
	wave := place.X().Mul(5).Add(time.Mul(0.7)).Sin().
		Mul(place.Y().Mul(4).Sub(time.Mul(0.5)).Sin()).
		Add(place.Length().Mul(7).Sub(time).Sin())
	lit := glass.Mul(wave.Mul(0.16).Add(1.02, near.Mul(1.1)))
	lit = lit.Add(glass.Mul(glass, near, 0.8))
	lit = lit.Div(lit.Mul(0.22).Add(0.82)) // keeps bright glass from turning white
	lit = lit.Mix(glass.Mul(1.5).Add(0.10), air.Mul(0.8))
	sparkle := time.Mul(3).Add(luck.Mul(80)).Sin().Max(0).Pow(24)
	b.SetColor(lit.Add(b.Vec(1, 0.95, 0.85).Mul(sparkle, air, 0.55)))
}

// toOne returns what is missing to 1.
func toOne(e *p5go.Expr) *p5go.Expr { return e.Neg().Add(1) }

// sized returns the place on a shape with its size, which p5 leaves out.
func (s *scene) sized(b *p5go.ShaderBuilder) *p5go.Expr {
	return b.Position().Mul(b.UniformVec3(func() (x, y, z float64) { return s.size[0], s.size[1], s.size[2] }))
}

// towerLook draws rows of tall windows into a plain cylinder.
func (s *scene) towerLook(b *p5go.ShaderBuilder) {
	time, position := s.clock(b), s.sized(b)
	depth := position.Y().Add(300) // below the round window
	angle := position.Z().Atan2(position.X())
	column := angle.Div(2 * math.Pi).Mul(24)
	number, row := column.Floor(), depth.Sub(26).Div(118).Floor()

	// A window is a box with a pointed arch on top.
	x, y := column.Fract().Sub(0.5).Abs().Mul(27.2), depth.Sub(26).Mod(118)
	arch := y.Greater(24).If(x.Sub(8.6), b.Vec(x.Add(8.4), y.Sub(24)).Length().Sub(17))
	outline := arch.Max(y.Sub(104))
	glass := outline.Smoothstep(0.5, -0.5).Mul(depth.Step(26))

	ring := number.Mul(0.37).Add(row.Mul(0.31), y.Div(13).Floor().Mul(0.23)).Fract().Mul(0.5).Add(0.42)
	color := s.window(b, b.Vec(angle.Cos(), angle.Sin()).Mul(ring, 0.5).Add(0.5), s.change(b))
	net := b.Vec(x.Add(y.Mul(0.6)), x.Sub(y.Mul(0.6))).Div(8.6).Fract().Sub(0.5).Abs()
	lead := net.X().Min(net.Y()).Smoothstep(0.02, 0.07).Mul(outline.Smoothstep(-0.6, -1.4))
	shine := depth.Mul(0.05).Sub(time.Mul(1.6)).Add(number).Sin().Mul(0.25).Add(0.75)

	rough := depth.Div(7).Floor().Mul(12.9).Add(number).Sin().Mul(43.7).Fract()
	stone := b.Vec(0.030, 0.032, 0.070).Mul(rough.Mul(0.4).Add(0.8))
	gold := b.Vec(0.75, 0.55, 0.24)
	stone = stone.Add(gold.Mul(outline.Sub(1.4).Abs().Smoothstep(1.7, 0.6), 0.55)) // a golden frame
	stone = stone.Add(gold.Mul(depth.Sub(16).Abs().Smoothstep(1.5, 0.5), 0.8))
	lit := stone.Mix(color.Mul(lead, shine, 1.25), glass)
	lit = lit.Mul(depth.Max(0).Mul(-0.0045).Exp()) // the tower is lost in the dark below
	facing := b.Normal().Normalize().Dot(b.CameraPosition().Normalize().Neg())
	b.SetColor(b.Vec(0.010, 0.014, 0.040).Mix(lit, facing.Add(0.6).Smoothstep(-0.05, 0.35)))
}

// goldLook colors the ring around the window.
func (s *scene) goldLook(b *p5go.ShaderBuilder) {
	position := b.Position()
	light := b.Normal().Normalize().Z().Neg().Max(0).Mul(0.65).Add(0.35)
	wave := position.Y().Atan2(position.X()).Mul(3).Add(s.clock(b).Mul(0.6)).Sin()
	glint := wave.Mul(0.5).Add(0.5).Pow(12)
	b.SetColor(b.Vec(0.92, 0.66, 0.28).Mul(light).Add(b.Vec(1, 0.9, 0.7).Mul(glint, 0.6)))
}

// beamLook draws the light that rises from the window.
func (s *scene) beamLook(b *p5go.ShaderBuilder) {
	time, position := s.clock(b), s.sized(b)
	strength := b.UniformFloat(func() float64 { return 0.30 + s.storm()*0.35 })
	fade := position.Y().Div(170).Add(0.5).Pow(2.4)
	angle := position.Z().Atan2(position.X())
	color := s.window(b, position.XZ().Div(200).Add(0.5), s.change(b))
	rays := angle.Mul(9).Add(time.Mul(0.35)).Sin().Mul(0.35).
		Add(angle.Mul(23).Sub(time.Mul(0.5)).Sin().Mul(0.30), 0.45)
	b.SetColor(color.Add(0.05).Mul(rays.Max(0), fade, strength))
}

// dustLook moves small points of light and draws them as soft disks. Like the
// glass, a point keeps its place as its color.
func (s *scene) dustLook(b *p5go.ShaderBuilder) {
	time, seed := s.clock(b), b.FillColor()
	corner := b.Position().XY()
	up := seed.Y().Add(time.Mul(seed.X().Mul(0.02).Add(0.012))).Fract()
	angle := seed.X().Mul(2 * math.Pi).Add(time.Mul(0.06, seed.Z().Add(0.4)))
	far := seed.Z().Sqrt().Mul(150)
	place := b.Vec(angle.Cos().Mul(far), up.Mul(-210).Add(40), angle.Sin().Mul(far))
	// The disk always faces the camera.
	b.SetCameraPosition(b.ToCamera(place).Add(b.Vec(corner.Mul(seed.X().Mul(1.6).Add(1)), 0)))

	color := b.Vec(0.45, 0.65, 1).Mix(b.Vec(1, 0.8, 0.5), seed.Z()).Mul(up.Mul(math.Pi).Sin())
	color = color.Mul(time.Mul(2).Add(seed.X().Mul(50)).Sin().Mul(0.45).Add(0.55))
	b.SetColor(b.PerVertex(color).Mul(toOne(corner.Length()).Max(0).Pow(2)))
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

// onCanvas reports whether a point is on the canvas. p5 reports the mouse
// anywhere on the page.
func onCanvas(x, y float64) bool {
	return x >= 0 && y >= 0 && x <= width && y <= height
}

// In WebGL mode, x points right, y points down and z points at the viewer.
type vec struct{ x, y, z float64 }

// unit gives a vector the length 1.
func unit(a vec) vec {
	d := math.Sqrt(a.x*a.x + a.y*a.y + a.z*a.z)
	return vec{a.x / d, a.y / d, a.z / d}
}

// smooth goes from 0 to 1 while v goes from one edge to the other.
func smooth(from, to, v float64) float64 {
	v = math.Max(0, math.Min((v-from)/(to-from), 1))
	return v * v * (3 - 2*v)
}
