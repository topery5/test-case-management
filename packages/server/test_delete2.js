const axios = require('axios');
const jwt = require('jsonwebtoken');

require('dotenv').config({ path: '../../.env' });

async function run() {
  const token = jwt.sign({ userId: '6d61892d-038c-4833-9ba0-f3f566ee0e88' }, process.env.JWT_SECRET);
  try {
    const res = await axios.delete(
      'http://localhost:5001/api/projects/b3acdd3b-1f2e-454a-a6e1-5bea9c0aea7d/cases/fa602b06-cb32-410c-aa58-e76890f250cf',
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("Success:", res.data);
  } catch (err) {
    if (err.response) {
      console.error("Error Status:", err.response.status);
      console.error("Error Data:", err.response.data);
    } else {
      console.error("Error Message:", err.message);
    }
  }
}

run();
