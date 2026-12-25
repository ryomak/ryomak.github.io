package main

import (
	"fmt"
	"image"
	"math"
	"time"

	asciianime "github.com/ryomak/ascii-anime"
	"github.com/ryomak/ascii-anime/capture"
	"github.com/ryomak/ascii-anime/convert"
	"github.com/ryomak/p5go"
)

const (
	cols = 116
	// Reds are dark in luma, so most of the ramp sits at the dark end.
	charset = " :;i=+xoXO$&%##@@@@@"

	irisR     = 138.0
	ringR     = irisR * 0.56
	blinkTime = 0.42 // seconds to close and open
	morphTime = 1.3  // seconds from tomoe to kaleidoscope
	petals    = 5
	lidSteps  = 24 // points along a lid
)

type rgb struct{ r, g, b float64 }

// eye is everything that carries over from one frame to the next.
type eye struct {
	last             time.Time
	targetX, targetY float64
	lookX, lookY     float64
	angle            float64
	morph            float64 // 0: three tomoe, 1: kaleidoscope
	kaleidoscope     bool    // where morph is heading
	nextBlink        float64 // seconds until the next blink starts
	blink            float64 // seconds into the current blink
	glyphSize        float64 // font size for the final text
}

func main() {
	var e eye
	p5go.Run("#canvas-detail",
		p5go.Setup(func(c *p5go.Canvas) {
			c.CreateCanvas(640, 400)
			e = newEye(c)
		}),
		p5go.MouseClicked(func(c *p5go.Canvas, m p5go.MouseClickedEvent) {
			if onCanvas(c, m.X, m.Y) {
				e.kaleidoscope = !e.kaleidoscope
			}
		}),
		p5go.Draw(func(c *p5go.Canvas) {
			e.update(c)
			grid, err := e.toText(c)
			if err != nil {
				fmt.Println(err)
				return
			}
			drawGrid(c, grid, e.glyphSize)
		}),
	)
	select {}
}

func newEye(c *p5go.Canvas) eye {
	x, y := c.Width()/2, c.Height()/2
	// Size the font so one glyph is exactly one cell wide.
	c.TextFont("monospace", 100)
	return eye{
		last: time.Now(), nextBlink: 2,
		targetX: x, targetY: y, lookX: x, lookY: y,
		glyphSize: c.Width() / cols * 1000 / c.TextWidth("MMMMMMMMMM"),
	}
}

// toText draws the eye and turns the picture into letters.
func (e *eye) toText(c *p5go.Canvas) (*asciianime.Frame, error) {
	// Draw about as small as the grid: the canvas then averages thin lines
	// into their cells, while the converter would skip some of them.
	shrink := cols / c.Width()
	c.Push()
	c.Scale(shrink)
	e.draw(c)
	c.Pop()
	img, err := capture.Query(".p5Canvas")
	if err != nil {
		return nil, err
	}
	// img is in device pixels, which outnumber canvas units on HiDPI screens.
	size := img.Bounds().Size()
	small := img.SubImage(image.Rect(0, 0, int(float64(size.X)*shrink), int(float64(size.Y)*shrink)))
	// The default mode is too heavy to run on every frame.
	return asciianime.ConvertImage(small, cols,
		asciianime.WithMode(convert.ModeASCII), asciianime.WithCharset(charset))
}

// update moves everything by one frame.
func (e *eye) update(c *p5go.Canvas) {
	now := time.Now()
	dt := math.Min(now.Sub(e.last).Seconds(), 0.1)
	e.last = now

	// Off the canvas, keep looking at the last point seen. p5 reports (0, 0)
	// until the mouse first moves.
	if mx, my := c.MouseX(), c.MouseY(); onCanvas(c, mx, my) && mx+my > 0 {
		e.targetX, e.targetY = mx, my
	}
	follow := 1 - math.Exp(-9*dt)
	e.lookX += (e.targetX - e.lookX) * follow
	e.lookY += (e.targetY - e.lookY) * follow

	step := dt / morphTime
	if !e.kaleidoscope {
		step = -step
	}
	e.morph = clamp(e.morph+step, 0, 1)
	// Fastest halfway through the change, calm at both ends.
	e.angle = math.Mod(e.angle+dt*(0.8+44*e.morph*(1-e.morph)), 2*math.Pi)
	e.updateBlink(c, dt)
}

func (e *eye) updateBlink(c *p5go.Canvas, dt float64) {
	if e.nextBlink > 0 {
		e.nextBlink -= dt
		return
	}
	e.blink += dt
	if e.blink >= blinkTime {
		e.blink = 0
		e.nextBlink = c.Random(2.5, 5.5)
	}
}

func (e *eye) draw(c *p5go.Canvas) {
	w, h := c.Width(), c.Height()
	x := w/2 + clamp((e.lookX-w/2)*0.36, -w*0.14, w*0.14)
	y := h/2 + clamp((e.lookY-h/2)*0.2, -h*0.07, h*0.07)

	drawSclera(c)
	drawIris(c, x, y)
	drawPattern(c, x, y, e.angle, smooth(e.morph))
	drawHighlights(c, x, y)
	drawLids(c, 1-math.Sin(math.Pi*e.blink/blinkTime))
}

// drawHighlights draws the light that the wet eye reflects.
func drawHighlights(c *p5go.Canvas, x, y float64) {
	c.NoStroke()
	c.Fill(255, 255, 255)
	c.Ellipse(x-irisR*0.36, y-irisR*0.42, irisR*0.34, irisR*0.24)
	c.Fill(255, 190, 180, 190)
	c.Ellipse(x+irisR*0.42, y+irisR*0.5, irisR*0.2, irisR*0.13)
}

// drawSclera draws the white of the eye, darker toward the edges.
func drawSclera(c *p5go.Canvas) {
	w, h := c.Width(), c.Height()
	c.Background(92, 70, 74)
	c.NoStroke()
	for i := 0; i < 9; i++ {
		t := float64(i) / 8
		fill(c, mix(rgb{112, 86, 90}, rgb{236, 230, 226}, t))
		c.Ellipse(w/2, h*0.53, w*(1.0-0.42*t), h*(1.15-0.4*t))
	}
}

// drawIris draws the red ring with its fibers.
func drawIris(c *p5go.Canvas, x, y float64) {
	c.NoStroke()
	for i := 0; i < 12; i++ {
		t := float64(i) / 11
		fill(c, mix(rgb{96, 0, 8}, rgb{255, 44, 30}, t))
		d := irisR * 2 * (1 - 0.72*t)
		c.Circle(x, y, d)
	}
	for i := 0; i < 40; i++ {
		a := float64(i) * math.Pi / 20
		in, out := 0.34, 0.9
		if i%2 == 0 {
			c.Stroke(60, 0, 6, 200)
		} else {
			c.Stroke(255, 140, 90, 190)
			in, out = 0.42+0.06*float64(i%3), 0.8
		}
		c.StrokeWeight(5)
		c.Line(x+math.Cos(a)*irisR*in, y+math.Sin(a)*irisR*in, x+math.Cos(a)*irisR*out, y+math.Sin(a)*irisR*out)
	}
	c.NoFill()
	c.Stroke(34, 0, 4)
	c.StrokeWeight(irisR * 0.11)
	c.Circle(x, y, irisR*1.95)
}

// drawPattern blends the three tomoe (m = 0) into the kaleidoscope (m = 1).
func drawPattern(c *p5go.Canvas, x, y, angle, m float64) {
	c.NoFill()
	c.Stroke(24, 0, 4)
	c.StrokeWeight(irisR * 0.065)
	c.Circle(x, y, ringR*2)

	c.NoStroke()
	c.Fill(6, 0, 2)
	c.Circle(x, y, irisR*0.42)

	// The tomoe sink into the pupil while the petals grow out of it.
	if s := 1 - m; s > 0.02 {
		for i := 0; i < 3; i++ {
			drawTomoe(c, x, y, angle+float64(i)*2*math.Pi/3, s)
		}
	}
	if m > 0.02 {
		drawFlower(c, x, y, angle, m)
	}
}

// drawFlower draws the kaleidoscope, made of three kites for each petal.
func drawFlower(c *p5go.Canvas, x, y, angle, size float64) {
	const step = 2 * math.Pi / petals
	for i := 0; i < petals; i++ {
		a := angle + float64(i)*step
		c.Fill(255, 84, 50)
		drawKite(c, x, y, a+step/2, 0.1*size, 0.38*size, 0.6*size, 0.5)
		c.Fill(6, 0, 2)
		drawKite(c, x, y, a, 0, 0.5*size, 0.94*size, 0.3)
		drawKite(c, x, y, a+step/2, 0.62*size, 0.78*size, 0.92*size, 0.18)
	}
}

// drawTomoe draws a comma: a round head on the ring with a tail that trails
// the rotation and thins out toward the rim.
func drawTomoe(c *p5go.Canvas, x, y, angle, s float64) {
	const beads = 12
	for i := 0; i < beads; i++ {
		t := float64(i) / (beads - 1)
		a := angle - 0.95*t
		r := (ringR + irisR*0.24*t*t) * s
		d := irisR * 0.34 * s
		if i > 0 {
			d *= 0.9 * (1 - 0.85*t)
		}
		c.Circle(x+math.Cos(a)*r, y+math.Sin(a)*r, d)
	}
}

// drawKite fills a kite along angle; radii are fractions of the iris and
// spread is the half angle at its widest point.
func drawKite(c *p5go.Canvas, x, y, angle, inner, mid, outer, spread float64) {
	c.BeginShape()
	for _, p := range [][2]float64{{inner, 0}, {mid, -spread}, {outer, 0}, {mid, spread}} {
		r := p[0] * irisR
		c.Vertex(x+math.Cos(angle+p[1])*r, y+math.Sin(angle+p[1])*r)
	}
	c.EndShape()
}

// drawLids draws the skin around the eye. open is 1 for a wide open eye and 0
// for a closed one.
func drawLids(c *p5go.Canvas, open float64) {
	h := c.Height()
	// Both lids meet on this line when open is 0.
	closed := func(u float64) float64 { return h * (0.62 + 0.04*u + 0.1*arch(u)) }
	upper := func(u float64) float64 { return closed(u) - 0.66*h*open*arch(u) }
	lower := func(u float64) float64 { return closed(u) + 0.2*h*open*arch(u) }

	// Shadow the upper lid casts on the eyeball.
	c.NoFill()
	c.Stroke(20, 0, 8, 70)
	for i := 0; i < 3; i++ {
		c.StrokeWeight(22 + 22*float64(i))
		drawCurve(c, upper, 0)
	}

	// Skin darkens away from the eye.
	c.NoStroke()
	for i := 0; i < 6; i++ {
		t := float64(i) / 5
		fill(c, mix(rgb{160, 106, 92}, rgb{16, 9, 12}, t))
		drawSkin(c, upper, -30*t*(1+t), 0)
		drawSkin(c, lower, 26*t*(1+t), h)
	}

	c.NoFill()
	c.Stroke(52, 28, 28)
	c.StrokeWeight(8)
	drawCurve(c, upper, -26)
	c.Stroke(6, 2, 4)
	c.StrokeWeight(15)
	drawCurve(c, upper, -3)
	c.StrokeWeight(6)
	drawCurve(c, lower, 2)
}

// arch is the lid profile: 0 at the eye corners (|u| >= 1), 1 in the middle.
func arch(u float64) float64 {
	return math.Pow(math.Max(0, 1-u*u), 0.8)
}

// lidVertices adds the lid curve, shifted down by dy, to the current shape.
// lid takes u, which is -1 and 1 at the eye corners.
func lidVertices(c *p5go.Canvas, lid func(float64) float64, dy float64) {
	for i := 0; i <= lidSteps; i++ {
		t := float64(i) / lidSteps
		c.Vertex(c.Width()*t, lid((t*2-1)/0.94)+dy)
	}
}

func drawCurve(c *p5go.Canvas, lid func(float64) float64, dy float64) {
	c.BeginShape()
	lidVertices(c, lid, dy)
	c.EndShape()
}

// drawSkin fills from the lid curve to the canvas edge at y = edge.
func drawSkin(c *p5go.Canvas, lid func(float64) float64, dy, edge float64) {
	c.BeginShape()
	c.Vertex(0, edge)
	lidVertices(c, lid, dy)
	c.Vertex(c.Width(), edge)
	c.EndShape()
}

// drawGrid paints runs of same-colored cells together, which takes far fewer
// p5 calls than going cell by cell.
func drawGrid(c *p5go.Canvas, grid *asciianime.Frame, glyphSize float64) {
	cw, ch := c.Width()/float64(grid.W), c.Height()/float64(grid.H)
	c.Background(0)
	c.NoStroke()
	c.TextFont("monospace", glyphSize)
	for y := 0; y < grid.H; y++ {
		top := float64(y) * ch
		eachRun(grid.W, func(x int) rgb {
			bg := grid.At(x, y).BG
			return coarse(bg.R, bg.G, bg.B)
		}, func(from, to int, color rgb) {
			fill(c, color)
			c.Rect(float64(from)*cw, top, float64(to-from)*cw+0.6, ch+0.6)
		})
		eachRun(grid.W, func(x int) rgb {
			fg := grid.At(x, y).FG
			return coarse(fg.R, fg.G, fg.B)
		}, func(from, to int, color rgb) {
			text := make([]rune, 0, to-from)
			for x := from; x < to; x++ {
				text = append(text, grid.At(x, y).Ch)
			}
			fill(c, color)
			c.Text(string(text), float64(from)*cw, top+ch*0.78)
		})
	}
}

// eachRun calls paint for every stretch of neighboring cells of one color.
func eachRun(n int, colorAt func(x int) rgb, paint func(from, to int, color rgb)) {
	from := 0
	for x := 1; x <= n; x++ {
		if x == n || colorAt(x) != colorAt(from) {
			paint(from, x, colorAt(from))
			from = x
		}
	}
}

// coarse rounds a color so that neighboring cells share it more often.
func coarse(r, g, b uint8) rgb {
	round := func(v uint8) float64 { return math.Round(float64(v)/12) * 12 }
	return rgb{round(r), round(g), round(b)}
}

func fill(c *p5go.Canvas, color rgb) {
	c.Fill(color.r, color.g, color.b)
}

func mix(a, b rgb, t float64) rgb {
	return rgb{a.r + (b.r-a.r)*t, a.g + (b.g-a.g)*t, a.b + (b.b-a.b)*t}
}

// smooth is slow at both ends: 0 and 1 stay, and values between them move.
func smooth(t float64) float64 {
	return t * t * (3 - 2*t)
}

// onCanvas reports whether a point is on the canvas. p5 reports the mouse
// anywhere on the page.
func onCanvas(c *p5go.Canvas, x, y float64) bool {
	return x >= 0 && y >= 0 && x <= c.Width() && y <= c.Height()
}

func clamp(v, lo, hi float64) float64 {
	return math.Max(lo, math.Min(hi, v))
}
