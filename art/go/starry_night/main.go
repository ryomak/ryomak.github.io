package main

import (
	"math"
	"math/rand"
	"syscall/js"

	"github.com/ryomak/p5go"
)

const (
	width, height = 640, 400
	wideBrushes   = 260
	fineBrushes   = 240 // these paint only the village
	mouseReach    = 60  // size of the swirl around the mouse
)

type rgb struct{ r, g, b float64 }

// A brush makes one stroke: it is put down somewhere, follows the flow for a
// few frames with the same color, and is then moved to a new place.
type brush struct {
	x, y, weight float64
	step         float64 // how far it moves in a frame
	dx, dy       float64 // direction of the last move
	color        rgb
	life         int
}

// A swirl turns the flow around its center. A negative spin turns the other way.
type swirl struct{ x, y, size, spin float64 }

// A light is the moon or a star.
type light struct{ x, y, size float64 }

var swirls = []swirl{
	{290, 135, 62, 1},
	{395, 175, 46, -1},
	{185, 215, 34, 1},
}

var lights = []light{
	{560, 72, 30}, // moon
	{170, 60, 13}, {262, 40, 10}, {372, 62, 14}, {462, 42, 9},
	{478, 150, 13}, {205, 138, 9}, {30, 95, 12}, {600, 190, 10},
}

// A mood is a set of colors for the whole picture. Click to change it.
type mood struct {
	sky              [5]rgb // from the dark to the bright bands
	star, moonShadow rgb
	hillLow, hillTop rgb
}

var moods = []mood{
	{ // night
		sky:  [5]rgb{{18, 32, 84}, {34, 72, 148}, {76, 128, 188}, {158, 194, 204}, {226, 222, 168}},
		star: rgb{255, 236, 150}, moonShadow: rgb{232, 164, 62},
		hillLow: rgb{16, 40, 62}, hillTop: rgb{58, 104, 112},
	},
	{ // sunset
		sky:  [5]rgb{{74, 24, 74}, {158, 44, 78}, {226, 96, 62}, {250, 168, 84}, {255, 226, 150}},
		star: rgb{255, 246, 196}, moonShadow: rgb{250, 120, 70},
		hillLow: rgb{44, 26, 60}, hillTop: rgb{128, 70, 84},
	},
	{ // northern lights
		sky:  [5]rgb{{8, 18, 48}, {14, 66, 84}, {30, 146, 122}, {120, 220, 150}, {224, 250, 190}},
		star: rgb{236, 246, 255}, moonShadow: rgb{150, 200, 226},
		hillLow: rgb{10, 24, 44}, hillTop: rgb{40, 90, 96},
	},
}

// scene is everything that carries over from one frame to the next.
type scene struct {
	brushes []brush // the wide ones first, then the fine ones

	// The new colors spread from the place of the click.
	mood, lastMood int // indexes in moods
	clickX, clickY float64
	spread         float64
}

func main() {
	s := scene{brushes: make([]brush, wideBrushes+fineBrushes), spread: 2000}
	p5go.Run("#canvas-detail",
		p5go.Setup(func(c *p5go.Canvas) {
			c.CreateCanvas(width, height)
			drawVillage(c)
			readVillage()
			c.Background(34, 72, 148)
		}),
		p5go.MousePressed(func(c *p5go.Canvas, m p5go.MouseEvent) {
			if onCanvas(m.X, m.Y) {
				s.click(m.X, m.Y)
			}
		}),
		p5go.Draw(func(c *p5go.Canvas) {
			// Background is never called again, so new strokes cover the old ones.
			s.spread += 7
			s.moveBrushes(c)
			s.drawEdges(c)
		}),
	)
	select {}
}

// click starts to change the picture to the next mood.
func (s *scene) click(x, y float64) {
	s.lastMood, s.mood = s.mood, (s.mood+1)%len(moods)
	s.clickX, s.clickY, s.spread = x, y, 0
}

// moodAt returns the colors that are used at a point.
func (s *scene) moodAt(x, y float64) *mood {
	if math.Hypot(x-s.clickX, y-s.clickY) < s.spread {
		return &moods[s.mood]
	}
	return &moods[s.lastMood]
}

// moveBrushes makes every stroke a little longer, and starts new ones.
func (s *scene) moveBrushes(c *p5go.Canvas) {
	t := float64(c.FrameCount()) * 0.03
	mouse := swirl{c.MouseX(), c.MouseY(), mouseReach, 1}
	for i := range s.brushes {
		b := &s.brushes[i]
		if b.life <= 0 {
			*b = s.newBrush(t, i >= wideBrushes)
		}
		b.life--
		dx, dy := flow(b.x, b.y, mouse)
		x, y := b.x+dx*b.step, b.y+dy*b.step
		before, _ := villageAt(b.x, b.y)
		if after, _ := villageAt(x, y); after != before {
			b.life = 0 // stop at the outline of a house
			continue
		}
		c.Stroke(b.color.r, b.color.g, b.color.b, 210)
		c.StrokeWeight(b.weight)
		c.Line(b.x, b.y, x, y)
		b.x, b.y, b.dx, b.dy = x, y, dx, dy
	}
}

// newBrush puts a brush down at a random place, in the color of that place.
func (s *scene) newBrush(t float64, fine bool) brush {
	b := brush{weight: 2 + rand.Float64()*2.5, step: 3, life: 4 + rand.Intn(6)}
	for {
		b.x, b.y = rand.Float64()*width, rand.Float64()*height
		if fine {
			b.x, b.y = 200+rand.Float64()*430, 244+rand.Float64()*150
		}
		if _, isVillage := villageAt(b.x, b.y); isVillage == fine {
			break // wide brushes would smear the houses
		}
	}
	if fine {
		b.weight, b.step, b.life = 1.1+rand.Float64()*0.9, 1.2, 2+rand.Intn(4)
	}
	color := colorAt(b.x, b.y, t, s.moodAt(b.x, b.y))
	// No two strokes of a painter have exactly the same color.
	shade := 0.82 + rand.Float64()*0.36
	b.color = rgb{color.r * shade, color.g * shade, color.b * shade}
	return b
}

// drawEdges makes the paint look thick: every wide stroke gets a lit edge on
// one side and a shadow on the other.
func (s *scene) drawEdges(c *p5go.Canvas) {
	c.StrokeWeight(0.7)
	c.Stroke(255, 250, 226, 46)
	for _, b := range s.brushes[:wideBrushes] {
		b.drawEdge(c, b.weight*0.36)
	}
	c.Stroke(6, 12, 34, 60)
	for _, b := range s.brushes[:wideBrushes] {
		b.drawEdge(c, -b.weight*0.42)
	}
}

// drawEdge draws a short line next to the stroke. A negative distance is on
// the other side.
func (b brush) drawEdge(c *p5go.Canvas, distance float64) {
	x, y := b.x+b.dy*distance, b.y-b.dx*distance
	c.Line(x-b.dx*3, y-b.dy*3, x, y)
}

// flow returns the direction, of length 1, in which a brush moves at a point.
func flow(x, y float64, mouse swirl) (float64, float64) {
	if color, ok := villageAt(x, y); ok {
		if color.r > color.b {
			return unit(0.5, 1) // down the roofs
		}
		return unit(1, 0.06*math.Sin(x))
	}
	if inCypress(x, y) {
		return unit(0.45*math.Sin(y*0.06+x*0.1), -1)
	}
	if y > hill(x) {
		return unit(1, hill(x+1)-hill(x))
	}
	vx, vy := 1.0, 0.45*math.Cos(x*0.014+y*0.01) // the wind
	turn := func(s swirl, strength float64) {
		dx, dy := x-s.x, y-s.y
		d := math.Hypot(dx, dy) + 0.001
		pull := s.spin * strength * math.Exp(-d*d/(s.size*s.size))
		vx -= dy / d * pull
		vy += dx / d * pull
	}
	for _, s := range swirls {
		turn(s, 7)
	}
	for _, l := range lights {
		turn(swirl{l.x, l.y, l.size * 2, 1}, 9)
	}
	turn(mouse, 7)
	return unit(vx, vy)
}

// colorAt is the picture itself: the color of every point at time t.
func colorAt(x, y, t float64, m *mood) rgb {
	if color, ok := villageAt(x, y); ok {
		return color
	}
	if inCypress(x, y) {
		return mix(rgb{14, 26, 24}, rgb{58, 72, 40}, 0.5+0.5*math.Sin(x*0.35+y*0.05))
	}
	if top := hill(x); y > top {
		stripe := 0.5 + 0.5*math.Sin((y-top)*0.22+x*0.02)
		return mix(m.hillLow, m.hillTop, stripe)
	}

	color := palette(m.sky[:], skyBand(x, y, t))
	for i, l := range lights {
		d := math.Hypot(x-l.x, y-l.y)
		twinkle := 1 + 0.12*math.Sin(t*2+float64(i)*1.7)
		if d < l.size*0.75 {
			color = m.star
			if i == 0 && math.Hypot(x-l.x-12, y-l.y+5) < l.size*0.6 {
				color = m.moonShadow // the dark side of the moon
			}
			continue
		}
		rings := 0.75 + 0.25*math.Cos(d*0.5-t*2)
		glow := math.Exp(-d/(l.size*1.5*twinkle)) * rings * 1.5
		color = mix(color, mix(m.star, m.sky[3], 0.25), math.Min(glow, 1))
	}
	return color
}

// skyBand returns how bright the sky is, from 0 to 1. Bands of light run
// through the sky and wind up around each swirl.
func skyBand(x, y, t float64) float64 {
	band := 0.32 + 0.16*math.Sin(y*0.07+math.Sin(x*0.012)*2-t*0.5) + 0.1*math.Sin(x*0.02-y*0.11+t*0.4)
	for _, s := range swirls {
		dx, dy := x-s.x, y-s.y
		d := math.Hypot(dx, dy)
		near := math.Exp(-d * d / (s.size * s.size * 1.6))
		spiral := 0.5 + 0.5*math.Sin(d*0.24-s.spin*math.Atan2(dy, dx)*2+t*1.5)
		band += near * (spiral*0.75 - 0.2)
	}
	return band
}

// hill returns the height of the hills at x.
func hill(x float64) float64 {
	return 298 + 20*math.Sin(x*0.011+2.6) + 9*math.Sin(x*0.027)
}

// inCypress reports whether a point is in the dark tree on the left.
func inCypress(x, y float64) bool {
	up := (400 - y) / 345 // 0 at the bottom, 1 at the top
	if up > 1 {
		return false
	}
	halfWidth := 42*math.Pow(1-up, 0.75) + 5*math.Sin(y*0.13)*(1-up)
	return math.Abs(x-92-8*math.Sin(y*0.022)) < halfWidth
}

type house struct {
	x, y, w, h float64 // the lower left corner of the front, and its size
	roof       rgb
}

// The village, from the back to the front.
var village = []house{
	{226, 326, 20, 11, rgb{88, 98, 124}}, {262, 322, 18, 12, rgb{150, 86, 58}}, {392, 324, 22, 11, rgb{84, 104, 128}},
	{440, 330, 20, 12, rgb{142, 90, 62}}, {490, 334, 22, 11, rgb{84, 98, 126}}, {552, 340, 24, 12, rgb{150, 88, 58}},
	{204, 346, 27, 15, rgb{150, 90, 60}}, {246, 350, 24, 17, rgb{82, 100, 132}}, {288, 346, 30, 15, rgb{160, 94, 60}},
	{376, 350, 28, 16, rgb{82, 102, 130}}, {420, 356, 30, 18, rgb{156, 88, 58}}, {470, 358, 26, 15, rgb{84, 100, 128}},
	{514, 366, 32, 18, rgb{150, 92, 62}}, {574, 372, 30, 16, rgb{80, 98, 130}},
	{232, 380, 34, 20, rgb{84, 104, 134}}, {286, 386, 32, 18, rgb{158, 92, 60}}, {388, 388, 36, 20, rgb{152, 88, 60}},
}

// villagePixels is a drawing of the village that the fine brushes copy.
var villagePixels [width * height]struct {
	rgb
	set bool
}

// villageAt returns the color of the village at a point, and whether it is there.
func villageAt(x, y float64) (rgb, bool) {
	if x < 0 || y < 0 || x >= width || y >= height {
		return rgb{}, false
	}
	p := villagePixels[int(y)*width+int(x)]
	return p.rgb, p.set
}

// readVillage takes the drawing off the canvas, where it was the only thing.
func readVillage() {
	ctx := canvasContext()
	w, h := ctx.Get("canvas").Get("width").Int(), ctx.Get("canvas").Get("height").Int()
	bytes := make([]byte, w*h*4) // red, green, blue, alpha
	// Go reads bytes from a Uint8Array only.
	data := ctx.Call("getImageData", 0, 0, w, h).Get("data")
	js.CopyBytesToGo(bytes, js.Global().Get("Uint8Array").New(data.Get("buffer")))
	for i := range villagePixels {
		x, y := i%width*w/width, i/width*h/height // a screen can have more pixels than the canvas
		p := bytes[(y*w+x)*4:]
		villagePixels[i].rgb = rgb{float64(p[0]), float64(p[1]), float64(p[2])}
		villagePixels[i].set = p[3] > 128
	}
}

// drawVillage draws the village once, as a model for the fine brushes.
func drawVillage(c *p5go.Canvas) {
	for i, h := range village {
		if i == 6 {
			drawChurch(c)
		}
		drawHouse(c, h)
	}
}

// drawHouse draws a front with a gable, and a long side that faces right.
func drawHouse(c *p5go.Canvas, h house) {
	depth, rise := h.w*0.9, h.h*0.75
	c.Stroke(14, 20, 40)
	c.StrokeWeight(1.1)
	x1, x2, x3 := h.x, h.x+h.w*0.55, h.x+h.w*0.55+depth
	top := h.y - h.h
	c.Fill(66, 86, 118)
	shape(c, x2, h.y, x3, h.y-2, x3, top-2, x2, top)
	c.Fill(104, 122, 142)
	shape(c, x1, h.y, x1, top, (x1+x2)/2, top-rise, x2, top, x2, h.y)
	c.Fill(h.roof.r, h.roof.g, h.roof.b)
	shape(c, (x1+x2)/2, top-rise, (x1+x2)/2+depth, top-rise-2, x3+2, top-1, x2, top+1)
	// A few strokes on the roof in lighter paint.
	c.Stroke(h.roof.r+50, h.roof.g+46, h.roof.b+34, 170)
	for v := 0.2; v < 1; v += 0.27 {
		x := (x1+x2)/2 + depth*v
		c.Line(x, top-rise+1, x+h.w*0.2, top-2)
	}
	c.NoStroke()
	c.Fill(255, 214, 96)
	c.Rect((x1+x2)/2-1.8, top+h.h*0.3, 3.6, h.h*0.4)
	c.Rect(x2+depth*0.25, top+h.h*0.28, 3.4, h.h*0.36)
	c.Rect(x2+depth*0.62, top+h.h*0.24, 3.4, h.h*0.36)
}

func drawChurch(c *p5go.Canvas) {
	c.Stroke(14, 20, 40)
	c.StrokeWeight(1.1)
	c.Fill(70, 92, 126)
	shape(c, 342, 350, 342, 330, 374, 328, 374, 348)
	c.Fill(88, 104, 134)
	shape(c, 340, 330, 346, 316, 374, 314, 378, 328)
	c.Fill(98, 120, 150)
	shape(c, 330, 352, 330, 306, 343, 306, 343, 352)
	c.Fill(58, 78, 118)
	shape(c, 328, 307, 336.5, 246, 345, 307)
	c.Stroke(130, 152, 178, 180)
	c.Line(334, 300, 336.5, 256)
	c.NoStroke()
	c.Fill(255, 214, 104)
	c.Rect(334.5, 316, 4, 9)
	c.Rect(354, 335, 4, 7)
	c.Rect(364, 334.5, 4, 7)
}

// shape draws a filled outline through points given as x, y, x, y, ...
func shape(c *p5go.Canvas, points ...float64) {
	c.BeginShape()
	for i := 0; i < len(points); i += 2 {
		c.Vertex(points[i], points[i+1])
	}
	c.EndShape(p5go.CLOSE)
}

// palette picks a color for a value from 0 to 1.
func palette(colors []rgb, v float64) rgb {
	v = math.Max(0, math.Min(v, 0.999)) * float64(len(colors)-1)
	i := int(v)
	return mix(colors[i], colors[i+1], v-float64(i))
}

func mix(a, b rgb, v float64) rgb {
	return rgb{a.r + (b.r-a.r)*v, a.g + (b.g-a.g)*v, a.b + (b.b-a.b)*v}
}

// unit gives a direction the length 1.
func unit(x, y float64) (float64, float64) {
	d := math.Hypot(x, y) + 0.001
	return x / d, y / d
}

// canvasContext returns the browser's own drawing functions for the canvas.
func canvasContext() js.Value {
	return js.Global().Get("document").Call("querySelector", ".p5Canvas").Call("getContext", "2d")
}

// onCanvas reports whether a point is on the canvas. p5 reports the mouse
// anywhere on the page.
func onCanvas(x, y float64) bool {
	return x >= 0 && y >= 0 && x <= width && y <= height
}
