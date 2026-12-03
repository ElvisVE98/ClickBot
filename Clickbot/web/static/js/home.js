

tsParticles.load("particles-js", {
  preset: "links",
  background: {
    color: {
      value: "transparent"
    }
  },
  particles: {
    color: {
      value: "#ffffff" 
    },
    links: {
      color: "#ffa900", 
      distance: 150,
      enable: true,
      opacity: 0.4,
      width: 1
    },
    move: {
      direction: "none",
      enable: true,
      outModes: {
        default: "bounce"
      },
      random: false,
      speed: 1.5,
      straight: false
    },
    number: {
      density: {
        enable: true,
        area: 800
      },
      value: 80
    },
    opacity: {
      value: 0.5
    },
    shape: {
      type: "circle"
    },
    size: {
      value: { min: 1, max: 3 }
    }
  },
  interactivity: {
    events: {
      onHover: {
        enable: true,
        mode: "grab" 
      },
      onClick: {
        enable: true,
        mode: "push" 
      }
    },
    modes: {
      grab: {
        distance: 200,
        links: {
          opacity: 1
        }
      },
      push: {
        quantity: 4
      }
    }
  },
  detectRetina: true
});