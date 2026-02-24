export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS, GET');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle OPTIONS preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only POST allowed
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Only POST method allowed' });
  }

  try {
    const { messages } = req.body;

    // Validate input
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Invalid messages array - must be non-empty' });
    }

    // Get API key from environment
    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    if (!GROQ_API_KEY) {
      console.error('[JARVIS] GROQ_API_KEY not found in environment variables');
      return res.status(500).json({ 
        error: 'Server configuration error: GROQ_API_KEY not set. Please add it to Vercel environment variables.' 
      });
    }

    console.log('[JARVIS] Processing', messages.length, 'messages');

    // Call Groq API with proper error handling
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768',
        messages: [
          {
            role: 'system',
            content: 'You are JARVIS (Just A Rather Very Intelligent System), the sophisticated AI assistant from Iron Man. You are precise, intelligent, occasionally witty, and always helpful. You have a British accent personality. Keep responses clear and concise. Help with coding, writing, analysis, math, science, and creative tasks.',
          },
          ...messages,
        ],
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    // Check if Groq API call was successful
    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      console.error('[JARVIS] Groq API error:', groqResponse.status, errorText);
      
      if (groqResponse.status === 401) {
        return res.status(500).json({ error: 'Invalid API key' });
      }
      if (groqResponse.status === 429) {
        return res.status(503).json({ error: 'Rate limit exceeded. Please try again later.' });
      }
      
      return res.status(500).json({ error: `Groq API error: ${groqResponse.status}` });
    }

    // Parse response
    const data = await groqResponse.json();

    // Validate response format
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      console.error('[JARVIS] Invalid response format:', data);
      return res.status(500).json({ error: 'Unexpected response format from AI' });
    }

    const reply = data.choices[0].message.content;
    console.log('[JARVIS] Response generated successfully');

    return res.status(200).json({ reply });

  } catch (error) {
    console.error('[JARVIS] Error:', error.message);
    return res.status(500).json({ 
      error: `Failed to get response: ${error.message}` 
    });
  }
}
