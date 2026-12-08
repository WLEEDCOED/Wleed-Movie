mod constants {
    pub const SUPPORTER_SUBTITLES_MAX_OFFSET_MS: i64 = 30_000;
    pub const SUPPORTER_SUBTITLES_OFFSET_STEP_MS: i64 = 250;
}

mod subtitle_alignment;

const MAX_CUES: usize = 12_000;

#[derive(Clone, Copy)]
#[repr(C)]
struct Cue {
    start: u32,
    end: u32,
}

static mut INPUT: [Cue; MAX_CUES * 2] = [Cue { start: 0, end: 0 }; MAX_CUES * 2];

#[no_mangle]
pub extern "C" fn input_ptr() -> *mut u32 {
    std::ptr::addr_of_mut!(INPUT).cast()
}

#[no_mangle]
pub extern "C" fn align_subtitles(reference_count: usize, candidate_count: usize) -> i32 {
    if reference_count > MAX_CUES || candidate_count > MAX_CUES {
        return i32::MIN;
    }
    // This WASM instance is single threaded. The caller fills both arrays before
    // invoking this function and cannot write them while it is active.
    let input = unsafe {
        std::slice::from_raw_parts(input_ptr().cast::<Cue>(), reference_count + candidate_count)
    };
    let convert = |cues: &[Cue]| -> Vec<(u64, u64)> {
        cues.iter().map(|cue| (u64::from(cue.start), u64::from(cue.end))).collect()
    };
    subtitle_alignment::align_from_reference_cues(
        &convert(&input[..reference_count]),
        &convert(&input[reference_count..]),
    ).map_or(i32::MIN, |offset| offset as i32)
}
