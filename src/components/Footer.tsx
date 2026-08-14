export default function Footer() {
  return (
    <footer className="bg-[#1a202c] text-white py-12">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex flex-col mb-4">
              <span className="font-orbitron text-2xl font-bold tracking-tighter leading-none">RISHABH</span>
              <span className="text-[#c53030] text-[10px] font-bold tracking-[0.2em] uppercase">The Family Shop</span>
            </div>
            <p className="text-gray-300 text-sm">
              Your one-stop shop for quality fashion and lifestyle products.
            </p>
          </div>

          <div>
            <h3 className="font-heading font-bold text-white mb-4 uppercase tracking-widest text-sm">Quick Links</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a href="#home" className="hover:text-[#c53030] transition-colors">Home</a></li>
              <li><a href="#categories" className="hover:text-[#c53030] transition-colors">Men's</a></li>
              <li><a href="#categories" className="hover:text-[#c53030] transition-colors">Women's</a></li>
              <li><a href="#categories" className="hover:text-[#c53030] transition-colors">Kids'</a></li>
              <li><a href="#contact" className="hover:text-[#c53030] transition-colors">Contact</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading font-bold text-white mb-4 uppercase tracking-widest text-sm">Customer Service</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li><a href="#" onClick={(e) => e.preventDefault()} className="hover:text-[#c53030] transition-colors cursor-pointer">Shipping Info</a></li>
              <li><a href="#" onClick={(e) => e.preventDefault()} className="hover:text-[#c53030] transition-colors cursor-pointer">Returns</a></li>
              <li><a href="#" onClick={(e) => e.preventDefault()} className="hover:text-[#c53030] transition-colors cursor-pointer">Size Guide</a></li>
              <li><a href="#" onClick={(e) => e.preventDefault()} className="hover:text-[#c53030] transition-colors cursor-pointer">FAQ</a></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading font-bold text-white mb-4 uppercase tracking-widest text-sm">Contact Info</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>Email: rishabhthefamilyshop2010@gmail.com</li>
              <li>Phone: +91 8310016186</li>
              <li>Address: New BVVS Complex, Bagalkot</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-8 pt-8 text-center">
          <p className="text-gray-400 text-sm">
            © 2024 Rishabh The Family Shop. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
