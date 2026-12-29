/**
 * Motion components from the design cheatsheet
 * ease-out, spring, scroll reveal, stagger, marquee, parallax, crossfade, shared element transition
 */

/**
 * Ease-Out Animation
 * Movement that starts fast and slows down at the end
 * Quick and natural - good default for anything appearing on screen
 * 
 * Usage: <motion.div animate={{ opacity: 1 }} transition={{ duration: 0.2, ease: "ease-out" }} />
 * 
 * Or via our animation keys:
 * <div className="reveal-up" />  <!-- reveals from bottom -->
 * <div className="stagger-enter" />  <!-- with staggered delay -->
 */

export const easings = {
  easeOut: "cubic-bezier(0.4, 0, 0.2, 1)",   // ease-out
  easeIn: "cubic-bezier(0.4, 0, 0.2, 1)",   // ease-in (similar)
  easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)", // ease-in-out
  spring: "var(--cubic-bezier-spring)",     // spring default
};

/**
 * Spring Animation
 * Behaves like a real spring - can slightly overshoot before settling
 * Works nicely for draggable elements, toggles, interactive components
 * 
 * Usage: <motion.div
 *   animate={{ x: 0 }}
 *   transition={{ type: "spring", stiffness: 300, damping: 30 }}
 * />
 * 
 * Minimal bounce version per cheatsheet:
 * transition={{ type: "spring", stiffness: 400, damping: 20, mass: 1 }}
 */

export const springs = {
  default: { type: "spring", stiffness: 300, damping: 30, mass: 1 },
  lowBounce: { type: "spring", stiffness: 400, damping: 20, mass: 1, dampingRatio: 0.9 },
  mediumBounce: { type: "spring", stiffness: 300, damping: 15, mass: 1, dampingRatio: 0.8 },
  highBounce: { type: "spring", stiffness: 200, damping: 10, mass: 1, dampingRatio: 0.5 },
};

/**
 * Scroll Reveal - Elements appear as user scrolls down
 * Usually with small fade and move up
 * Only once per element
 * Turn off for reduced-motion users
 * 
 * Usage: <ScrollReveal>
 *   <p>This appears when scrolled into view</p>
 * </ScrollReveal>
 * 
 * Or via IntersectionObserver:
 * const handleReveal = useScrollReveal({ distance: "16px", timeout: 200 });
 */

interface ScrollRevealProps {
  distance?: string;
  timeout?: number;
  once?: boolean;
  className?: string;
}

export function ScrollReveal({ distance = "16px", timeout = 200, once = true, className }: ScrollRevealProps) {
  const [isVisible, setIsVisible] = React.useState(false);

  React.useEffect(() => {
    const element = document.querySelector('[data-reveal]');
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (once) observer.disconnect();
        }
      },
      {
        rootMargin: distance,
        threshold: 0.1,
      }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [distance, timeout, once]);

  return (
    <div
      className`
        opacity-0
        translate-y-${once ? "4" : "0"}
        transition-opacity translate-y
        duration-${timeout}
        ease-out
        data-[data-visible]:opacity-100
        data-[data-visible]:translate-y-0
        ${className || ""}
      `
    >
      {children}
    </div>
  );
}

/**
 * Stagger - Group of items appearing one after another with tiny delays
 * 
 * Usage: In a list or grid:
 * <div className="stagger-children">
 *   {items.map(item => (
 *     <div key={item.id} className="stagger-item">
 *       {item.content}
 *     </div>
 *   ))}
 * </div>
 * 
 * Or via CSS variable:
 * <div className="stagger-enter" style={{ '--stagger-index': index }} />
 */

interface StaggerChildProps {
  children: React.ReactNode;
  baseDelay?: number; // ms, default 50ms
}

export function StaggerChildren({ children, baseDelay = 50 }: StaggerChildProps) {
  const handlesRef = React.useRef<Array<{ current: HTMLDivElement | null }>>([]);

  React.useEffect(() => {
    const elements = handlesRef.current;
    
    elements.forEach((handle, index) => {
      if (!handle.current) return;
      
      const delay = index * baseDelay;
      
      handle.current.style.transitionDelay = `${delay}ms`;
      handle.current.style.transitionTimingFunction = "var(--ease-editorial)";
    });
  }, [baseDelay]);

  return (
    <div
      className="relative"
      ref={handlesRef}
    >
      {children}
    </div>
  );
}

/** Individual staggered child */
export function StaggerChild({ child, index, baseDelay = 50 }: { child: React.ReactNode; index: number; baseDelay?: number }) {
  const delay = index * (baseDelay || 50);

  return (
    <div
      style={{
        animationDelay: `${delay}ms`,
        animationTimingFunction: "var(--ease-editorial)",
      }}
    >
      {child}
    </div>
  );
}

/**
 * Marquee - Row of content continuously moving sideways in loop
 * Customer logos or testimonials row
 * Slow speed, pause on hover
 * Edge fade on both sides
 * 
 * Usage: <Marquee
 *   items={insurerLogos}
 *   speed={20} // lower = slower
 *   pauseOnHover
 * >
 *   {items.map(logo => <img key={logo} src={logo.src} alt={logo.name} />)}
 * </Marquee>
 */

interface MarqueeProps {
  items: React.ReactNode;
  speed?: number; // px per frame, default ~1px for slow marquee
  pauseOnHover?: boolean;
  className?: string;
}

export function Marquee({ items, speed = 1, pauseOnHover = true, className }: MarqueeProps) {
  const [isHovering, setIsHovering] = React.useState(false);

  React.useEffect(() => {
    const scrollContainer = document.querySelector('[data-marquee]');
    if (!scrollContainer) return;

    const scrollAmount = speed;

    const scrollHandler = () => {
      if (isHovering) return;
      scrollContainer.scrollLeft += scrollAmount;
    };

    const tick = setInterval(scrollHandler, 16);

    scrollContainer.addEventListener("mouseenter", () => setIsHovering(true));
    scrollContainer.addEventListener("mouseleave", () => setIsHovering(false));

    return () => {
      clearInterval(tick);
      scrollContainer.removeEventListener("mouseenter", () => setIsHovering(true));
      scrollContainer.removeEventListener("mouseleave", () => setIsHovering(false));
    };
  }, [speed, isHovering]);

  return (
    <div
      className`
        overflow-x-auto
        scroll-snap-x mandatory
        -webkit-overflow-scrolling: touch
        data-marquee
        ${className || ""}
      `
      style={{ scrollBehavior: "auto" }}
    >
      <div className="inline-flex gap-2">
        {items}
      </div>
    </div>
  );
}

/**
 * Parallax - Different layers moving at different speeds during scroll
 * Creates sense of depth
 * Easy to overdo - little goes a long way
 * 
 * Usage: <Parallax factor={0.5}>
 *   <bgLayer>...</bgLayer>
 *   <contentLayer>...</contentLayer>
 * </Parallax>
 * 
 * factor: 0.5 means background moves at half the speed of foreground
 */

interface ParallaxProps {
  factor?: number; // 0.0 to 1.0, default 0.5
  children: React.ReactNode;
  className?: string;
}

export function Parallax({ factor = 0.5, children, className }: ParallaxProps) {
  const [scrollY, setScrollY] = React.useState(0);

  React.useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      className`
        transform
        data-[scrollY>${0}]:translate-y-[calc(${factor} * var(--scrollY))]
        will-change-transform
        ${className || ""}
      `
    >
      {children}
    </div>
  );
}

/**
 * Crossfade - When one element fades out while another fades in, in same place
 * Used for tab transitions, theme switches
 * 
 * Usage: When switching tabs:
 * <div
 *   className="crossfade-transition"
 *   style={{ transitionOpacity: "150ms var(--ease-editorial)" }}
 * >
 *   Content fading in/out
 * </div>
 */

export const crossfade = {
  transition: "opacity 150ms var(--ease-editorial)",
  enter: { opacity: 1 },
  exit: { opacity: 0 },
};

/**
 * Shared Element Transition - Element moves between screens maintaining identity
 * Thumbnail grows into full header image when opening project
 * Helps users maintain mental map across navigation
 * 
 * Usage: On project click:
 * shared-element-transition={{
 *   from: "thumbnail",
 *   to: "header-image",
 *   transformation: "scale-to-fit",
 * }}
 */

interface SharedElementTransitionProps {
  fromElement: string; // CSS selector or ref
  toElement: string; // CSS selector or ref
  onComplete?: () => void;
}

export functionSharedElementTransition({
  fromElement,
  toElement,
  onComplete,
}: SharedElementTransitionProps) {
  // This would use the Web Animations API or Framer Motion
  // For now, documentation of the pattern
  return null;
}