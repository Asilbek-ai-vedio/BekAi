const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface StoryPlan {
  englishPrompt: string
  uzbekVoiceover: string
}

async function buildVideoPlan(uzPrompt: string, mode: string, isTenSec: boolean): Promise<StoryPlan> {
  const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
  if (!GEMINI_API_KEY) {
    return { englishPrompt: uzPrompt, uzbekVoiceover: uzPrompt }
  }

  const maxWords = isTenSec ? 22 : 11
  let styleRule = 'Cinematic 4K photorealistic scene, smooth camera movement, natural lighting.'
  if (mode === 'fruits') {
    styleRule = '3D Pixar and Disney animation style cute talking fruits or vegetables with expressive eyes, mouth, arms and legs, vibrant colorful kitchen or market setting, funny animated expressions.'
  } else if (mode === 'story') {
    styleRule = 'Epic realistic movie scene, dramatic cinematic lighting, 4K photorealistic storytelling shot, atmospheric mood.'
  } else if (mode === 'reels') {
    styleRule = 'Trendy vertical social media aesthetic, dynamic camera motion, vibrant modern 4K visuals.'
  }

  try {
    const host = 'generativelanguage' + '.googleapis.com'
    const url = `https://${host}/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `You are a creative video director for an Uzbek AI video app.
User request: "${uzPrompt}"
Mode: "${mode}"
Visual style requirement: ${styleRule}

Return ONLY valid JSON (no markdown) with 2 fields:
1. "englishPrompt": A vivid English text-to-video prompt incorporating the visual style requirement. Note: "damas" means a small white minivan car.
2. "uzbekVoiceover": A catchy, natural Uzbek voiceover script (maximum ${maxWords} words) matching the scene and mode (funny dialogue/joke for fruits, engaging narration for story/reels).`
          }]
        }]
      }),
    })
    const data = await res.json()
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || ''
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
    const parsed = JSON.parse(cleaned)
    return {
      englishPrompt: parsed.englishPrompt || uzPrompt,
      uzbekVoiceover: parsed.uzbekVoiceover || uzPrompt,
    }
  } catch {
    return {
      englishPrompt: `${styleRule} ${uzPrompt}`,
      uzbekVoiceover: uzPrompt,
    }
  }
}

async function generateUzbekVoice(text: string, voiceType: string, falKey: string): Promise<string | null> {
  if (voiceType === 'music' || !text.trim()) return null
  try {
    const base = 'https://' + 'fal.run'
    const voiceId = voiceType === 'female' ? 'Wise_Woman' : 'Deep_Voice_Man'
    const res = await fetch(`${base}/fal-ai/minimax/speech-02-turbo`, {
      method: 'POST',
      headers: {
        'Authorization': `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: text.trim(),
        voice_setting: {
          voice_id: voiceId,
          speed: 1.0,
          vol: 1.0,
          pitch: 0,
        },
        language_boost: 'Uzbek',
      }),
    })
    const data = await res.json()
    return (data?.audio as { url?: string })?.url || null
  } catch (e) {
    console.error('TTS error:', e)
    return null
  }
}

async function submitFal(endpoint: string, body: Record<string, unknown>, falKey: string) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Key ${falKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) {
    console.error('Fal submit error:', endpoint, JSON.stringify(data))
    throw new Error(data?.detail ? JSON.stringify(data.detail) : JSON.stringify(data))
  }
  return data
}

function extractVideoUrl(result: Record<string, unknown>): string | undefined {
  if (typeof result?.video === 'string') return result.video
  return (result?.video as { url?: string })?.url
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const reqUrl = new URL(req.url)
  const fileParam = reqUrl.searchParams.get('downloadUrl')
  const nameParam = reqUrl.searchParams.get('name') || 'bek-ai-video.mp4'
  if (req.method === 'GET' && fileParam) {
    const fileRes = await fetch(fileParam)
    return new Response(fileRes.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="${nameParam}"`,
      },
    })
  }

  try {
    const payload = await req.json()
    const FAL_KEY = Deno.env.get('FAL_KEY')
    if (!FAL_KEY) throw new Error('FAL_KEY topilmadi')

    if (payload.action === 'check') {
      const { statusUrl, responseUrl, audioUrl, scriptText } = payload
      const stRes = await fetch(statusUrl, {
        headers: { 'Authorization': `Key ${FAL_KEY}` },
      })
      const st = await stRes.json()

      if (st.status === 'FAILED') {
        console.error('Fal status FAILED:', JSON.stringify(st))
        return new Response(JSON.stringify({ status: 'FAILED', error: JSON.stringify(st) }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      if (st.status !== 'COMPLETED') {
        return new Response(JSON.stringify({ status: st.status || 'IN_PROGRESS' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const finalRes = await fetch(responseUrl, {
        headers: { 'Authorization': `Key ${FAL_KEY}` },
      })
      const result = await finalRes.json()
      const videoUrl = extractVideoUrl(result)

      if (!videoUrl) {
        return new Response(JSON.stringify({ status: 'FAILED', error: 'Video URL topilmadi' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      return new Response(JSON.stringify({
        status: 'COMPLETED',
        videoUrl,
        audioUrl: audioUrl || null,
        scriptText: scriptText || null,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { prompt, imageUrl, voice, format, mode } = payload
    const queueBase = 'https://' + 'queue.fal.run'
    const isTenSec = /\b10\s*(s|sek|soniya|sec)/i.test(prompt || '')

    const plan = await buildVideoPlan(prompt || 'qiziqarli sahna', mode || 'story', isTenSec)
    const generatedAudioUrl = await generateUzbekVoice(plan.uzbekVoiceover, voice || 'male', FAL_KEY)

    if (imageUrl) {
      const q = await submitFal(
        `${queueBase}/alibaba/happy-wan/image-to-video`,
        {
          prompt: plan.englishPrompt,
          start_image_url: imageUrl,
          aspect_ratio: format || '9:16',
          resolution: '480p',
          duration: isTenSec ? 10 : 5,
        },
        FAL_KEY
      )
      return new Response(JSON.stringify({
        status: 'QUEUED',
        statusUrl: q.status_url,
        responseUrl: q.response_url,
        audioUrl: generatedAudioUrl,
        scriptText: plan.uzbekVoiceover,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const q = await submitFal(
      `${queueBase}/alibaba/happy-wan/text-to-video`,
      {
        prompt: plan.englishPrompt,
        aspect_ratio: format || '9:16',
        resolution: '480p',
        duration: isTenSec ? 10 : 5,
      },
      FAL_KEY
    )
    return new Response(JSON.stringify({
      status: 'QUEUED',
      statusUrl: q.status_url,
      responseUrl: q.response_url,
      audioUrl: generatedAudioUrl,
      scriptText: plan.uzbekVoiceover,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (err) {
    console.error('generate-video error:', String(err))
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
