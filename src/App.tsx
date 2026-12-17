import { Routes, Route } from 'react-router'
import Landing from './pages/Landing'
import Playground from './pages/Playground'
import Auditor from './pages/Auditor'
import Studio from './pages/Studio'
import Catalog from './pages/Catalog'
import Login from "./pages/Login"
import NotFound from "./pages/NotFound"

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/playground" element={<Playground />} />
      <Route path="/auditor" element={<Auditor />} />
      <Route path="/studio" element={<Studio />} />
      <Route path="/catalog" element={<Catalog />} />
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
