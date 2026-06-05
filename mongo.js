const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');
 
const app = express();
app.use(cors());
app.use(express.json());
 
// Serve your HTML/CSS/JS from the same folder as this file (not a /public subfolder)
app.use(express.static(path.join(__dirname)));
 
// ── Connect to MongoDB ────────────────────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/byangz_rental')
  .then(() => console.log('✅ Connected to MongoDB!'))
  .catch(err => console.error('❌ Could not connect to MongoDB:', err));
 
// ── Schemas ───────────────────────────────────────────────────────────────
 
const costumeSchema = new mongoose.Schema({
  costume_name:  { type: String, required: true },
  category:      { type: String, required: true },
  size:          { type: String, required: true },
  color:         { type: String, required: true },
  quantity:      { type: Number, required: true },
  rental_price:  { type: Number, required: true },
  status:        { type: String, default: 'Available' }
});
 
const rentalSchema = new mongoose.Schema({
  costumer_name:     { type: String, required: true },
  costume_name:      { type: String, required: true },
  cellphone_number:  { type: String, required: true },
  borrow_date:       { type: String, required: true },
  return_date:       { type: String, required: true },
  rental_price:      { type: Number, required: true },
  paid_status:       { type: String, default: 'Not Paid' },
  returned:          { type: Boolean, default: false },
  actual_return:     { type: String, default: null }
});
 
const Costume = mongoose.model('Costume', costumeSchema);
const Rental  = mongoose.model('Rental', rentalSchema);
 
// ── Costume Routes ────────────────────────────────────────────────────────
 
// GET all costumes
app.get('/api/costumes', async (req, res) => {
  try {
    const costumes = await Costume.find();
    res.json(costumes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
 
// POST add a costume
app.post('/api/costumes', async (req, res) => {
  try {
    const newCostume = new Costume(req.body);
    await newCostume.save();
    res.status(201).json(newCostume);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
 
// PUT update a costume
app.put('/api/costumes/:id', async (req, res) => {
  try {
    const updated = await Costume.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Costume not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
 
// DELETE a costume
app.delete('/api/costumes/:id', async (req, res) => {
  try {
    await Costume.findByIdAndDelete(req.params.id);
    res.json({ message: 'Costume deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
 
// ── Rental Routes ─────────────────────────────────────────────────────────
 
// GET all active rentals (not returned)
app.get('/api/rentals', async (req, res) => {
  try {
    const rentals = await Rental.find({ returned: false });
    res.json(rentals);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
 
// GET return history (returned items)
app.get('/api/rentals/history', async (req, res) => {
  try {
    const history = await Rental.find({ returned: true });
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
 
// POST create a new rental
app.post('/api/rentals', async (req, res) => {
  try {
    const rental = new Rental(req.body);
    await rental.save();
 
    // Mark costume as Rented
    await Costume.findOneAndUpdate(
      { costume_name: req.body.costume_name },
      { status: 'Rented' }
    );
 
    res.status(201).json(rental);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
 
// PUT process a return
app.put('/api/rentals/:id/return', async (req, res) => {
  try {
    const rental = await Rental.findByIdAndUpdate(
      req.params.id,
      { returned: true, actual_return: new Date().toISOString().split('T')[0] },
      { new: true }
    );
    if (!rental) return res.status(404).json({ error: 'Rental not found' });
 
    // Mark costume as Available again
    await Costume.findOneAndUpdate(
      { costume_name: rental.costume_name },
      { status: 'Available' }
    );
 
    res.json(rental);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
 
// DELETE clear return history
app.delete('/api/rentals/history', async (req, res) => {
  try {
    await Rental.deleteMany({ returned: true });
    res.json({ message: 'History cleared' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
 
// ── Start Server ──────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;;
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});