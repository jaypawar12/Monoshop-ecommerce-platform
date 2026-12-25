import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, Phone, Mail, MapPin } from "lucide-react";
import { Instagram, Facebook, Twitter, Youtube } from "lucide-brands";
import { CATEGORIES } from "@mono/types";
import { fetchCategories } from "@mono/api-client";

export default function Footer() {
  const [categories, setCategories] = useState<string[]>(CATEGORIES);

  useEffect(() => {
    fetchCategories()
      .then((cats) => {
        if (cats.length > 0) setCategories(cats);
      })
      .catch(() => {});
  }, []);

  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-main">
        {/* Brand */}
        <div className="footer-col footer-brand-col">
          <Link to="/" className="footer-brand">
            <ShoppingBag size={22} strokeWidth={2.3} />
            MonoShop
          </Link>
          <p className="footer-tagline">
            Fresh groceries — fruits, vegetables & dairy — delivered straight to
            your door. Quality you can trust.
          </p>
          <div className="footer-socials">
            <a href="#" aria-label="Instagram">
              <Instagram size={18} />
            </a>
            <a href="#" aria-label="Facebook">
              <Facebook size={18} />
            </a>
            <a href="#" aria-label="Twitter">
              <Twitter size={18} />
            </a>
            <a href="#" aria-label="YouTube">
              <Youtube size={18} />
            </a>
          </div>
        </div>

        {/* Shop links */}
        <div className="footer-col">
          <h4>Shop</h4>
          <ul>
            <li>
              <Link to="/shop">All Products</Link>
            </li>
            <li>
              <Link to="/cart">Your Cart</Link>
            </li>
            <li>
              <Link to="/orders">My Orders</Link>
            </li>
            <li>
              <Link to="/track">Track Order</Link>
            </li>
          </ul>
        </div>

        {/* Categories */}
        <div className="footer-col">
          <h4>Categories</h4>
          <ul>
            {categories.map((c) => (
              <li key={c}>
                <Link to={`/category/${encodeURIComponent(c)}`}>{c}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact */}
        <div className="footer-col">
          <h4>Contact</h4>
          <ul className="footer-contact">
            <li>
              <Phone size={15} />
              <a href="tel:+919876543210">+91 98765 43210</a>
            </li>
            <li>
              <Mail size={15} />
              <a href="mailto:hello@monoshop.com">hello@monoshop.com</a>
            </li>
            <li>
              <MapPin size={15} />
              <span>
                123 Market Road,
                <br />
                Ahmedabad, India
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {year} MonoShop. All rights reserved.</span>
        <div className="footer-legal">
          <a href="#">Privacy Policy</a>
          <span className="dot">•</span>
          <a href="#">Terms of Service</a>
        </div>
      </div>
    </footer>
  );
}
