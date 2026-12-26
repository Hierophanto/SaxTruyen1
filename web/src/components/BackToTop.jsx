import { useEffect, useState } from 'react';

// "Back to top" button once the page is scrolled past about a screen.
export default function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(scrollY > 600);
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  return show && <button className="to-top" aria-label="Lên đầu trang" onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>;
}
