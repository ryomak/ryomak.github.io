package main

import (
	"fmt"
	"math"
	"math/rand"
	"syscall/js"
	"time"

	"github.com/ryomak/p5go"
)

const (
	width, height = 640, 400

	count  = 3000 // particles
	dot    = 2.6  // size of one particle
	colors = 12

	scatterTime = 0.9 // seconds the particles fly freely after a click
	holdTime    = 5.0 // seconds to gather and stay in shape
	fallTime    = 1.8 // seconds to crumble

	mouseRadius = 70.0
)

// Edit this list to change the shapes.
var words = []string{"Go", "p5.js", "♥"}

type point struct{ x, y float64 }

type particle struct{ x, y, vx, vy float64 }

// scene is everything that carries over from one frame to the next.
type scene struct {
	particles []particle
	targets   [][]point // one list of target points per word
	word      int
	clock     float64 // < 0: scattered, < holdTime: gathering, after that: crumbling
	last      time.Time
	ctx       js.Value // the browser's own drawing functions, which can fill a whole path at once
}

func main() {
	var s scene
	p5go.Run("#canvas-detail",
		p5go.Setup(func(c *p5go.Canvas) {
			c.CreateCanvas(width, height)
			c.ColorMode(p5go.HSB)
			c.NoStroke()
			s = newScene()
		}),
		p5go.MouseClicked(func(c *p5go.Canvas, m p5go.MouseClickedEvent) {
			if onCanvas(m.X, m.Y) {
				s.scatter(m.X, m.Y)
			}
		}),
		p5go.Draw(func(c *p5go.Canvas) {
			s.update(c.MouseX(), c.MouseY())
			s.draw(c)
		}),
	)
	select {}
}

func newScene() scene {
	s := scene{ctx: canvasContext()}
	for _, w := range words {
		// A blank word has no points to gather at.
		if points := textPoints(w); len(points) > 0 {
			s.targets = append(s.targets, points)
		}
	}
	if len(s.targets) == 0 {
		s.targets = [][]point{{{width / 2, height / 2}}} // no words: gather in the center
	}
	for i := 0; i < count; i++ {
		s.particles = append(s.particles, particle{x: rand.Float64() * width, y: rand.Float64() * height})
	}
	return s
}

// scatter throws every particle away from the click and restarts the clock.
func (s *scene) scatter(mx, my float64) {
	s.clock = -scatterTime
	for i, p := range s.particles {
		s.particles[i] = burst(p, mx, my)
	}
}

// update advances the clock and moves every particle by one frame.
func (s *scene) update(mx, my float64) {
	now := time.Now()
	dt := math.Min(now.Sub(s.last).Seconds(), 1.0/30)
	s.last = now
	s.clock += dt
	if s.clock > holdTime+fallTime {
		s.clock = 0
		s.word = (s.word + 1) % len(s.targets)
	}

	// The mouse is at (0, 0) until it first moves.
	pushing := onCanvas(mx, my) && mx+my > 0
	goal := s.targets[s.word]
	for i, p := range s.particles {
		ax, ay := force(p, goal[i%len(goal)], s.clock)
		if pushing {
			px, py := push(p, mx, my)
			ax, ay = ax+px, ay+py
		}
		s.particles[i] = move(p, ax, ay, dt)
	}
}

// force picks what drives a particle at this point of the cycle.
func force(p particle, target point, clock float64) (ax, ay float64) {
	switch {
	case clock < 0: // scattered: fly freely
		return 0, 0
	case clock < holdTime: // gathering
		return pull(p, target)
	case clock < holdTime+p.x/width: // crumbling starts from the left side
		return 0, 0
	default:
		return 0, 900 // gravity
	}
}

// textPoints writes the text on a hidden canvas and returns evenly spaced
// points inside the letters, at most one per particle, in random order.
func textPoints(text string) []point {
	ctx := js.Global().Get("OffscreenCanvas").New(width, height).Call("getContext", "2d")
	ctx.Set("font", "bold 100px sans-serif")
	size := math.Min(100*width*0.85/ctx.Call("measureText", text).Get("width").Float(), height*0.85)
	ctx.Set("font", fmt.Sprintf("bold %.0fpx sans-serif", size))
	ctx.Set("textAlign", "center")
	ctx.Set("textBaseline", "middle")
	ctx.Call("fillText", text, width/2, height/2)

	pixels := make([]byte, width*height*4) // red, green, blue, alpha
	js.CopyBytesToGo(pixels, ctx.Call("getImageData", 0, 0, width, height).Get("data"))

	// Widen the gap until there is a particle for every point.
	for gap := 1.0; ; gap += 0.05 {
		var points []point
		for y := 0.0; y < height; y += gap {
			for x := 0.0; x < width; x += gap {
				if alpha := pixels[(int(y)*width+int(x))*4+3]; alpha > 127 {
					points = append(points, point{x, y})
				}
			}
		}
		if len(points) <= count {
			rand.Shuffle(len(points), func(i, j int) { points[i], points[j] = points[j], points[i] })
			return points
		}
	}
}

// pull is a damped spring toward the target.
func pull(p particle, to point) (ax, ay float64) {
	return (to.x-p.x)*40 - p.vx*8, (to.y-p.y)*40 - p.vy*8
}

// push drives particles near the mouse away, harder the closer they are.
func push(p particle, mx, my float64) (ax, ay float64) {
	dx, dy := p.x-mx, p.y-my
	d := math.Hypot(dx, dy) + 0.01
	if d > mouseRadius {
		return 0, 0
	}
	force := 9000 * (1 - d/mouseRadius)
	return dx / d * force, dy / d * force
}

// burst throws a particle away from the click.
func burst(p particle, mx, my float64) particle {
	angle := math.Atan2(p.y-my, p.x-mx) + rand.Float64() - 0.5
	speed := 300 + rand.Float64()*900
	return particle{p.x, p.y, math.Cos(angle) * speed, math.Sin(angle) * speed}
}

// move applies the acceleration and bounces off the canvas edges.
func move(p particle, ax, ay, dt float64) particle {
	vx, vy := p.vx+ax*dt, p.vy+ay*dt
	x, y := p.x+vx*dt, p.y+vy*dt
	if x < 0 || x > width-dot {
		x, vx = math.Max(0, math.Min(width-dot, x)), -vx*0.5
	}
	if y < 0 || y > height-dot {
		y, vy = math.Max(0, math.Min(height-dot, y)), -vy*0.5
	}
	return particle{x, y, vx, vy}
}

// draw joins all squares of one color into a single SVG path. Each p5 call
// crosses from Go to JS, so one big path per color is much faster than a Rect
// call per particle.
func (s *scene) draw(c *p5go.Canvas) {
	var paths [colors][]byte
	for _, p := range s.particles {
		// Color follows the position, and speed shifts it.
		i := int(p.x/width*colors*0.7+math.Hypot(p.vx, p.vy)/150) % colors
		paths[i] = fmt.Appendf(paths[i], "M%.1f %.1fh%gv%gh-%gz", p.x, p.y, dot, dot, dot)
	}
	c.Background(230, 60, 7, 0.35) // see-through, so moving particles leave trails
	for i, path := range paths {
		// p5 sets fillStyle on this same context, so the fill below uses the color.
		c.Fill(170+float64(i)*180/colors, 70, 100)
		s.ctx.Call("fill", js.Global().Get("Path2D").New(string(path)))
	}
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
