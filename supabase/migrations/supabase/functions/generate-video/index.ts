const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function translateToEnglishPrompt(uzPrompt: string): Promise<string> {
  const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
  if (!GEMINI_API_KEY) return uzPrompt
  try {
    const host = 'generativelanguage' + '.googleapis.com'
    const url = `https://${host}/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_API_KEY}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Translate this Uzbek video request into a clear, vivid, safe, cinematic English video prompt. Note: "damas" means a small white minivan car. Return ONLY the English prompt, nothing else:\n\n${uzPrompt}`
          }]
        }]
      }),
    })
    const data = await res.json()
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || uzPrompt
  } catch {
    return uzPrompt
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

function calcMultipleOf4Frames(audioDuration?: number): number {
  const raw = Math.ceil((audioDuration || 5) * 16)
  const clamped = Math.min(120, Math.max(80, raw))
  return Math.floor(clamped / 4) * 4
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
      const { statusUrl, responseUrl, jobType, nextPayload } = payload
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

      if (jobType === 'clone' && nextPayload) {
        const clonedAudioUrl = (result?.audio as { url?: string })?.url || nextPayload.voiceUrl
        const queueBase = 'https://' + 'queue.fal.run'

        if (nextPayload.sourceVideoUrl) {
          const q = await submitFal(
            `${queueBase}/fal-ai/sync-lipsync`,
            {
              model: 'lipsync-1.9.0-beta',
              video_url: nextPayload.sourceVideoUrl,
              audio_url: clonedAudioUrl,
              sync_mode: 'cut_off',
            },
            FAL_KEY
          )
          return new Response(JSON.stringify({
            status: 'QUEUED',
            jobType: 'video',
            statusUrl: q.status_url,
            responseUrl: q.response_url,
          }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
        }

        const q = await submitFal(
          `${queueBase}/fal-ai/wan/v2.2-14b/speech-to-video`,
          {
            image_url: nextPayload.imageUrl,
            audio_url: clonedAudioUrl,
            prompt: `Keep exact original camera framing and full body distance, do not zoom in on face, static camera, ${nextPayload.englishPrompt}, realistic lip sync, natural body and arm gestures`,
            resolution: '480p',
            num_frames: 120,
            num_inference_steps: 20,
          },
          FAL_KEY
        )
        return new Response(JSON.stringify({
          status: 'QUEUED',
          jobType: 'video',
          statusUrl: q.status_url,
          responseUrl: q.response_url,
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
      }

      const videoUrl = extractVideoUrl(result)
      if (!videoUrl) {
        console.error('No videoUrl in result:', JSON.stringify(result))
        return new Response(JSON.stringify({ status: 'FAILED', error: JSON.stringify(result) }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      return new Response(JSON.stringify({ status: 'COMPLETED', videoUrl }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { prompt, imageUrl, sourceVideoUrl, voiceUrl, format, cloneVoice, audioDuration } = payload
    const queueBase = 'https://' + 'queue.fal.run'
    const englishPrompt = await translateToEnglishPrompt(
      prompt || 'A person speaking naturally to the camera with subtle smile and realistic lip sync'
    )

    if (voiceUrl && cloneVoice && prompt && prompt.trim().length > 0 && (imageUrl || sourceVideoUrl)) {
      const q = await submitFal(
        `${queueBase}/fal-ai/minimax/voice-clone`,
        {
          audio_url: voiceUrl,
          text: prompt.trim(),
          model: 'speech-02-turbo',
          noise_reduction: true,
          need_volume_normalization: true,
          accuracy: 0.8,
        },
        FAL_KEY
      )
      return new Response(JSON.stringify({
        status: 'QUEUED',
        jobType: 'clone',
        statusUrl: q.status_url,
        responseUrl: q.response_url,
        nextPayload: { imageUrl, sourceVideoUrl, voiceUrl, englishPrompt, audioDuration },
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    if (sourceVideoUrl && voiceUrl) {
      const q = await submitFal(
        `${queueBase}/fal-ai/sync-lipsync`,
        {
          model: 'lipsync-1.9.0-beta',
          video_url: sourceVideoUrl,
          audio_url: voiceUrl,
          sync_mode: 'cut_off',
        },
        FAL_KEY
      )
      return new Response(JSON.stringify({
        status: 'QUEUED',
        jobType: 'video',
        statusUrl: q.status_url,
        responseUrl: q.response_url,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    if (imageUrl && voiceUrl) {
      const frames = calcMultipleOf4Frames(audioDuration)
      const q = await submitFal(
        `${queueBase}/fal-ai/wan/v2.2-14b/speech-to-video`,
        {
          image_url: imageUrl,
          audio_url: voiceUrl,
          prompt: `Keep exact original camera framing and full body distance, do not zoom in on face, static camera, ${englishPrompt}, realistic lip sync, natural body and arm gestures`,
          resolution: '480p',
          num_frames: frames,
          num_inference_steps: 20,
        },
        FAL_KEY
      )
      return new Response(JSON.stringify({
        status: 'QUEUED',
        jobType: 'video',
        statusUrl: q.status_url,
        responseUrl: q.response_url,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const enhancedPrompt = `${englishPrompt}, photorealistic, cinematic 4k, natural lighting, smooth motion`
    const isTenSec = /\b10\s*(s|sek|soniya|sec)/i.test(prompt || '')

    if (imageUrl) {
      const q = await submitFal(
        `${queueBase}/alibaba/happy-wan/image-to-video`,
        {
          prompt: enhancedPrompt,
          start_image_url: imageUrl,
          aspect_ratio: format || '9:16',
          resolution: '480p',
          duration: isTenSec ? 10 : 5,
        },
        FAL_KEY
      )
      return new Response(JSON.stringify({
        status: 'QUEUED',
        jobType: 'video',
        statusUrl: q.status_url,
        responseUrl: q.response_url,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const q = await submitFal(
      `${queueBase}/alibaba/happy-wan/text-to-video`,
      {
        prompt: enhancedPrompt,
        aspect_ratio: format || '9:16',
        resolution: '480p',
        duration: isTenSec ? 10 : 5,
      },
      FAL_KEY
    )
    return new Response(JSON.stringify({
      status: 'QUEUED',
      jobType: 'video',
      statusUrl: q.status_url,
      responseUrl: q.response_url,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (err) {
    console.error('generate-video error:', String(err))
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
