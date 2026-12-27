// Bound optional assets so an unavailable resource cannot lock the frontend.
export async function withDeadline(task, milliseconds) {
  let timer;
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Loading timed out')), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function decodeImage(image) {
  return withDeadline(image.decode(), 10000).catch(() => {
    // Keep a missing image from appearing late on an already visible screen.
    image.removeAttribute('src');
    image.hidden = true;
    image.classList.add('unavailable');
  });
}
