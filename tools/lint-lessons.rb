#!/usr/bin/env ruby
# Lints the lessons against docs/lesson-format.md and lessons/check-kinds.yaml.
# Ruby's standard library only:  ruby tools/lint-lessons.rb [lessons-dir]
# Exit status 1 when there are errors. Warnings don't fail the run.
require 'yaml'
require 'json'
require 'set'

ROOT = File.expand_path(ARGV[0] || File.join(__dir__, '..', 'lessons'))
KINDS_FILE = File.join(ROOT, 'check-kinds.yaml')
SPEC = YAML.safe_load(File.read(KINDS_FILE, encoding: 'UTF-8'))
KINDS = SPEC['kinds']
MODIFIERS = SPEC['modifiers'].keys
TOP_KEYS = %w[units checks_from checks advice fixtures variants stretch check_sets milestones data]
FRONT_KEYS = %w[id title module level minutes skills requires runs_in start variants spec_from assets
                actions hand_in]
ADVICE_KEYS = %w[id when say]
ADVICE_WHEN = %w[fails passes feature_absent feature_present sketch_dof_above volume_near ci_status]
FIXTURE_KEYS = %w[passes fails as with_artifact with_open_design note builds_with_errors]
NUMERIC_KINDS = %w[volume area mass body_volumes center_of_mass]

$errors = []
$warnings = []
def err(where, msg) = $errors << "#{where}: #{msg}"
def warn(where, msg) = $warnings << "#{where}: #{msg}"

def load_yaml(path)
  YAML.safe_load(File.read(path, encoding: 'UTF-8'), aliases: true)
rescue => e
  err(path.sub("#{ROOT}/", ''), "YAML: #{e.message.lines.first.strip}")
  nil
end

def front_matter(path)
  text = File.read(path, encoding: 'UTF-8')
  m = text.match(/\A---\n(.*?)\n---\n/m) or return nil
  YAML.safe_load(m[1], aliases: true)
end

def form_of(v)
  case v
  when Numeric then 'number'
  when String then 'string'
  when true, false then 'bool'
  when Array then 'list'
  when Hash then 'mapping'
  when nil then 'null'
  end
end

# Validates one kind's value. `where` names the item.
def check_kind(where, kind, value)
  spec = KINDS[kind]
  forms = spec['forms'] || []
  f = form_of(value)
  if f == 'mapping'
    if forms.include?('map') || spec['open']
      # any keys
    elsif forms.include?('keys')
      bad = value.keys.map(&:to_s) - (spec['keys'] || [])
      err(where, "#{kind}: unknown key(s) #{bad.join(', ')} (allowed: #{(spec['keys'] || []).join(', ')})") unless bad.empty?
    else
      err(where, "#{kind}: a mapping isn't allowed (forms: #{forms.join(', ')})")
    end
  elsif !forms.include?(f)
    err(where, "#{kind}: a #{f} isn't allowed (forms: #{forms.join(', ')})")
  end
  if spec['values'] && f == 'string' && !spec['values'].include?(value)
    err(where, "#{kind}: #{value.inspect} isn't one of #{spec['values'].join(', ')}")
  end
end

# `expect` under a kind: either nested checks (several kinds allowed) or result fields.
def check_expect(where, kind, expect)
  mode = KINDS[kind]['expect']
  if mode.nil?
    err(where, "#{kind} takes no expect")
  elsif mode == 'open'
    nil
  elsif !expect.is_a?(Hash)
    err(where, 'expect must be a mapping')
  elsif mode == 'checks'
    expect.each do |k, v|
      next if %w[tol body].include?(k)
      if KINDS[k]
        if v.is_a?(Hash) && v.key?('expect')
          fields = KINDS[k]['expect']
          if fields.is_a?(Array)
            bad = v['expect'].is_a?(Hash) ? v['expect'].keys - fields - %w[tol] : ['(not a mapping)']
            err(where, "expect: #{k}'s expect: unknown field(s) #{bad.join(', ')}") unless bad.empty?
          else
            err(where, "expect: #{k} takes no expect of its own")
          end
          v = v.reject { |key, _| key == 'expect' }
        end
        check_kind("#{where} expect", k, v)
        err(where, "expect: #{k} can't be nested in expect") if KINDS[k]['expect'] == 'checks'
      else
        err(where, "expect: unknown kind #{k}")
      end
    end
  else
    bad = expect.keys - mode - %w[tol]
    err(where, "expect: unknown field(s) #{bad.join(', ')} for #{kind} (allowed: #{mode.join(', ')})") unless bad.empty?
  end
end

def numeric_target?(kind, value, expect)
  return true if NUMERIC_KINDS.include?(kind)
  return true if expect.is_a?(Hash) && (expect.keys & NUMERIC_KINDS).any?
  false
end

# Checks a list of check items; returns their ids.
def check_items(where, items, sets = {})
  ids = []
  unless items.is_a?(Array)
    err(where, 'checks must be a list')
    return ids
  end
  items.each_with_index do |item, n|
    w = "#{where}[#{n}]"
    unless item.is_a?(Hash)
      err(w, 'a check item must be a mapping')
      next
    end
    if item.key?('apply')
      bad = item.keys - %w[apply on prefix]
      err(w, "apply: unknown key(s) #{bad.join(', ')}") unless bad.empty?
      set = sets[item['apply']]
      if set
        ids.concat(set.map { |i| "#{item['prefix']}#{i}" })
      else
        err(w, "apply: no check set #{item['apply']}")
      end
      next
    end
    id = item['id']
    w = "#{where} #{id}" if id
    err(w, 'no id') unless id
    err(w, 'no label') unless item['label']
    kinds = item.keys - MODIFIERS
    unknown = kinds.reject { |k| KINDS[k] }
    known = kinds - unknown
    known -= known.flat_map { |k| KINDS[k]['companions'] || [] } if known.size > 1
    err(w, "unknown key(s) #{unknown.join(', ')}") unless unknown.empty?
    err(w, "more than one kind: #{known.join(', ')}") if known.size > 1
    err(w, 'no kind') if kinds.empty?
    if (kind = known.first)
      check_kind(w, kind, item[kind])
      check_expect(w, kind, item['expect']) if item.key?('expect')
      if numeric_target?(kind, item[kind], item['expect']) && !item['derive']
        warn(w, 'numeric target without derive')
      end
      if item['derive'].to_s.start_with?('measured') && !item['sanity']
        warn(w, 'measured target without sanity bounds')
      end
    elsif item.key?('expect') && kinds.empty?
      err(w, 'expect without a kind')
    end
    ids << id.to_s if id
  end
  dup = ids.group_by(&:itself).select { |_, v| v.size > 1 }.keys
  err(where, "duplicate check id(s) #{dup.join(', ')}") unless dup.empty?
  ids
end

def check_ids_ref(where, ref, ids)
  Array(ref).each do |r|
    next if r == 'all'
    err(where, "unknown check id #{r}") unless ids.include?(r.to_s)
  end
end

def check_fixtures(where, dir, fixtures, ids)
  return err(where, 'fixtures must be a mapping') unless fixtures.is_a?(Hash)
  fixtures.each do |file, spec|
    w = "#{where} fixtures #{file}"
    err(w, "no such file") unless File.exist?(File.join(dir, file.to_s))
    next err(w, 'must be a mapping') unless spec.is_a?(Hash)
    bad = spec.keys - FIXTURE_KEYS
    err(w, "unknown key(s) #{bad.join(', ')}") unless bad.empty?
    check_ids_ref(w, spec['passes'], ids)
    check_ids_ref(w, spec['fails'], ids)
    err(w, 'names no checks') unless spec['passes'] || spec['fails']
    if spec['fails'] && spec['passes'].is_a?(Array) && (both = Array(spec['fails']) & spec['passes']).any?
      err(w, "both passes and fails #{both.join(', ')}")
    end
  end
end

def check_advice(where, advice, ids)
  Array(advice).each_with_index do |a, n|
    w = "#{where} advice #{a.is_a?(Hash) && a['id'] || n}"
    next err(w, 'must be a mapping') unless a.is_a?(Hash)
    bad = a.keys - ADVICE_KEYS
    err(w, "unknown key(s) #{bad.join(', ')}") unless bad.empty?
    err(w, 'no say') unless a['say']
    cond = a['when']
    next err(w, 'no when') unless cond.is_a?(Hash)
    cond.each do |k, v|
      if %w[fails passes].include?(k)
        check_ids_ref(w, v, ids)
      elsif KINDS[k]
        nil # a kind used as a condition; its value is a pattern, not a target
      elsif !ADVICE_WHEN.include?(k)
        err(w, "unknown condition #{k}")
      end
    end
  end
end

def lint_check_yaml(rel, dir, d)
  return err(rel, 'not a mapping') unless d.is_a?(Hash)
  bad = d.keys - TOP_KEYS
  err(rel, "unknown top-level key(s) #{bad.join(', ')}") unless bad.empty?
  sets = {}
  (d['check_sets'] || {}).each do |name, items|
    sets[name] = check_items("#{rel} check_sets.#{name}", items)
  end
  ids = check_items("#{rel} checks", d['checks'] || [], sets)
  err(rel, 'no checks') if ids.empty? && !d['checks_from']
  all_ids = ids.dup
  if d['stretch']
    s = d['stretch']
    bad = s.keys - %w[graded timeout_s checks fixtures]
    err(rel, "stretch: unknown key(s) #{bad.join(', ')}") unless bad.empty?
    sids = check_items("#{rel} stretch", s['checks'] || [], sets)
    all_ids += sids
    check_fixtures("#{rel} stretch", dir, s['fixtures'], ids + sids) if s['fixtures']
  end
  (d['variants'] || {}).each do |name, v|
    err(rel, "variant #{name} isn't by-hand, assistant or reviewer") unless %w[by-hand assistant reviewer].include?(name)
    next unless v.is_a?(Hash)
    bad = v.keys - %w[checks fixtures advice]
    err(rel, "variant #{name}: unknown key(s) #{bad.join(', ')}") unless bad.empty?
    err(rel, "variant #{name}: start belongs in the front matter (start: {#{name}: …})") if v['start']
    refs, items = Array(v['checks']).partition { |c| c.is_a?(String) }
    check_ids_ref("#{rel} variants.#{name}", refs, ids)
    vids = refs + check_items("#{rel} variants.#{name}", items, sets)
    check_fixtures("#{rel} variants.#{name}", dir, v['fixtures'], vids) if v['fixtures']
    check_advice("#{rel} variants.#{name}", v['advice'], vids)
  end
  (d['milestones'] || {}).each { |m, list| check_ids_ref("#{rel} milestone #{m}", list, all_ids) }
  check_advice(rel, d['advice'], all_ids) unless d['checks_from']
  check_fixtures(rel, dir, d['fixtures'], all_ids) if d['fixtures'] && !d['checks_from']
  err(rel, 'no fixtures') unless d['fixtures'] || d['checks_from']
  # Every wrong/right file must be a fixture somewhere.
  listed = [d['fixtures'], d.dig('stretch', 'fixtures'), *(d['variants'] || {}).values.map { |v| v.is_a?(Hash) && v['fixtures'] }]
           .compact.select { |h| h.is_a?(Hash) }.flat_map(&:keys).map(&:to_s)
  Dir[File.join(dir, '{wrong,right}', '**', '*')].select { |f| File.file?(f) }.each do |f|
    r = f.sub("#{dir}/", '')
    warn(rel, "#{r} isn't listed in fixtures") unless listed.any? { |l| r == l || r.start_with?(l.end_with?('/') ? l : "#{l}/") }
  end
end


# ── scripts ────────────────────────────────────────────────────────────────────────────────
# The handle inventory (tools/handle-inventory.mjs) of the newest SolidCraft release, if one
# was made: it isn't kept in the repository, so without one the script targets go unchecked.
HANDLES = File.expand_path(ENV['CRAFTLAB_HANDLES'] || File.join(__dir__, '..', 'build', 'handles'))
INV_FILE = Dir[File.join(HANDLES, 'solidcraft-*.json')].max_by { |f| Gem::Version.new(f[/solidcraft-([\d.]+)\.json/, 1] || '0') }
INV = INV_FILE && JSON.parse(File.read(INV_FILE, encoding: 'UTF-8'))
$handle_stats = Hash.new(0)
SCRIPT_EXPECT = %w[dialog params check error] # besides the check kinds
# Targets whose names come from the design (bodies, features, rows): only the family is checked.
DYNAMIC = %w[row eye fold indent timeline timeline_gap param drawing_view menu assistant]

if INV
  ALL_HANDLES = Set.new(
    INV['surfaces'].values.flatten +
    INV['ribbon'].flat_map { |t, e| ["tab:#{t.sub(/\Ain-sketch /, '')}"] + e['buttons'].flat_map { |b| ["toolbar:#{b}", "button:#{b}"] } + e['panels'].map { |pn, cmds| ["panel:#{t.sub(/\Ain-sketch /, '')}:#{pn}"] + cmds.map { |c| "menu:#{c}" } }.flatten } +
    INV['commands'].values.flat_map { |c| c['dialog'] + c['appeared'] }
  )
  ON_RIBBON = Set.new(INV['ribbon'].values.flat_map { |e| e['buttons'] + e['panels'].values.flatten })
end

def similar(name, pool)
  d = ->(a, b) {
    m = Array.new(a.size + 1) { |i| [i] + [0] * b.size }
    (0..b.size).each { |j| m[0][j] = j }
    (1..a.size).each { |i| (1..b.size).each { |j| m[i][j] = [m[i-1][j] + 1, m[i][j-1] + 1, m[i-1][j-1] + (a[i-1].casecmp?(b[j-1]) ? 0 : 1)].min } }
    m[a.size][b.size]
  }
  pool.min_by(3) { |p| d.(name.downcase, p.downcase) }
end

# Fields a dialog shows: `dialog:<name>` handles, minus the structural ones.
def dialog_fields(cmd)
  c = INV && INV['commands'][cmd] or return nil
  c['dialog'].map { |h| h.sub(/\Adialog:/, '') }
           .reject { |h| h.empty? || h =~ /\A(row|section|button|checkbox|control|action|report|inline|table|list):/ }
           .map { |h| h.sub(/:[^:]*\z/, '') if h.count(':') > 0 && false; h }
end

def check_handle(where, target)
  return unless INV && target.is_a?(String)
  family = target[/\A([a-z_]+):/, 1] or return
  return if %w[world sketch paper plane axis dimension face edge prompt].include?(family)
  $handle_stats[:targets] += 1
  if DYNAMIC.include?(family)
    nil
  elsif !ALL_HANDLES.include?(target)
    $handle_stats[:unknown] += 1
    warn(where, "handle #{target} isn't in the #{INV['solidcraft']} inventory; nearest: #{similar(target, ALL_HANDLES.select { |h| h.start_with?("#{family}:") }).join(', ')}")
  end
end

def lint_script(rel, d)
  (d['scenes'] || {}).each do |scene, sc|
    next unless sc.is_a?(Hash)
    dialog = nil
    Array(sc['steps']).each do |st|
      next unless st.is_a?(Hash)
      w = "#{rel} #{scene}/#{st['id']}"
      Array(st['do']).each do |a|
        name, arg = a.is_a?(Hash) ? a.first : [a.to_s, nil]
        case name
        when 'open'
          cmd = arg.is_a?(Hash) ? arg['command'] : arg
          dialog = cmd
          next unless INV
          $handle_stats[:opens] += 1
          if !INV['commands'][cmd]
            warn(w, "open: #{cmd} isn't in the inventory")
          elsif !(arg.is_a?(Hash) && (arg['via'] || arg['jump'])) && !ON_RIBBON.include?(cmd)
            $handle_stats[:off_ribbon] += 1
            warn(w, "open: #{cmd} has no ribbon button; use {command: #{cmd}, via: search}")
          end
        when 'edit' then dialog = nil
        when 'ok', 'cancel' then dialog = nil
        when 'fill', 'choose', 'check'
          next unless INV && arg.is_a?(Hash) && dialog && (fields = dialog_fields(dialog)) && !fields.empty?
          own = INV['commands'][dialog]
          arg.each_key do |f|
            $handle_stats[:fields] += 1
            next if fields.include?(f.to_s)
            # A handle of its own (param:width), or a family the dialog draws per row (param:*).
            next if (own['dialog'] + own['appeared']).include?(f.to_s)
            fam = f.to_s[/\A([a-z_]+):/, 1]
            next if fam && DYNAMIC.include?(fam) && (own['dialog'] + own['appeared']).any? { |h| h.start_with?("#{fam}:") }
            $handle_stats[:unknown_fields] += 1
            warn(w, "#{name}: #{dialog} has no field #{f.inspect} (#{INV['solidcraft']}); nearest: #{similar(f.to_s, fields).join(', ')}")
          end
        when 'expect'
          next unless arg.is_a?(Hash)
          arg.each_key do |k|
            next if SCRIPT_EXPECT.include?(k) || KINDS[k] || MODIFIERS.include?(k)
            err(w, "expect: #{k} is neither a check kind nor one of #{SCRIPT_EXPECT.join(', ')}")
          end
        end
        walk = ->(x) { x.is_a?(Hash) ? x.each_value(&walk) : x.is_a?(Array) ? x.each(&walk) : check_handle(w, x) }
        walk.(arg) unless %w[fill choose check type caption].include?(name)
      end
    end
  end
end

# ── front matter values the build and the shell read ───────────────────────────────────────
VARIANTS = %w[by-hand assistant reviewer]
RUNS_IN = %w[web desktop terminal]
# Page actions the shells implement, and the argument each takes.
ACTIONS = { 'open-sample' => 'sample', 'open-asset' => 'asset', 'send-prompt' => 'prompt', 'open-start' => 'variant' }
SAMPLES = ['Sample Plate', 'Sheet Metal Bracket', 'Hinge Assembly', 'Plastic Enclosure', 'Bolted Flange', 'Vent Plate']

# Handed-out files live in the content bucket, listed in files.json (tools/lesson-files.mjs).
FILES_JSON = File.join(ROOT, 'files.json')
BUCKET_FILES = File.exist?(FILES_JSON) ? JSON.parse(File.read(FILES_JSON)) : {}
FETCH_HINT = 'node tools/lesson-files.mjs fetch'

# A file the lesson hands out (a file: start or an asset): present, and kept in the bucket.
def lint_handout(where, dir, rel, what)
  key = File.join(dir, rel).sub("#{ROOT}/", '')
  return err(where, "#{what} #{rel} is in files.json but not here: run #{FETCH_HINT}") if BUCKET_FILES[key] && !File.file?(File.join(dir, rel))
  return err(where, "#{what} #{rel} isn't a file in the lesson") unless File.file?(File.join(dir, rel))
  warn(where, "#{what} #{rel} is in git: hand-outs belong in the bucket (node tools/lesson-files.mjs add)") unless BUCKET_FILES[key]
end

def lint_start(where, dir, value)
  s = value.to_s
  case s
  when 'blank' then nil
  when /\Asample:(.+)\z/
    err(where, "start #{s}: no built-in sample #{$1.inspect} (#{SAMPLES.join(', ')})") unless SAMPLES.include?($1)
  when /\Afile:(.+)\z/
    lint_handout(where, dir, $1, "start #{s}:")
  when /\Afolder:(.+)\z/
    err(where, "start #{s}: no folder #{$1} in the lesson") unless File.directory?(File.join(dir, $1))
  when /\.json\z/
    err(where, "start #{s}: no command script #{s} in the lesson") unless File.file?(File.join(dir, s))
  else
    err(where, "start #{s.inspect} isn't blank, sample:<name>, file:<path>, folder:<dir> or a command script")
  end
end

def lint_front_matter(where, dir, fm)
  variants = Array(fm['variants'])
  err(where, 'variants must be a non-empty list') if variants.empty?
  (variants - VARIANTS).each { |v| err(where, "variant #{v} isn't one of #{VARIANTS.join(', ')}") }
  runs = Array(fm['runs_in'])
  err(where, 'runs_in must be a non-empty list') if runs.empty?
  (runs - RUNS_IN).each { |r| err(where, "runs_in #{r} isn't one of #{RUNS_IN.join(', ')}") }
  err(where, 'the assistant variant runs only on the desktop: runs_in needs desktop') if variants.include?('assistant') && !runs.include?('desktop')
  start = fm['start']
  if start.is_a?(Hash)
    (start.keys - variants).each { |k| err(where, "start names variant #{k}, which the lesson doesn't have") }
    start.each_value { |v| lint_start(where, dir, v) }
  elsif start.nil?
    err(where, 'no start (blank for an empty design)')
  else
    lint_start(where, dir, start)
  end
  Array(fm['assets']).each do |a|
    # An .sc kept as its command script is built, and stays in git.
    next if a.to_s.end_with?('.sc') && File.file?(File.join(dir, a.to_s.sub(/\.sc\z/, '.json')))
    lint_handout(where, dir, a.to_s, 'asset')
  end
  Array(fm['actions']).each_with_index do |a, n|
    w = "#{where} actions[#{n}]"
    next err(w, 'must be a mapping') unless a.is_a?(Hash)
    arg = ACTIONS[a['id']]
    next err(w, "id #{a['id'].inspect} isn't one of #{ACTIONS.keys.join(', ')}") unless arg
    bad = a.keys - ['id', 'label', 'runs_in', arg]
    err(w, "unknown key(s) #{bad.join(', ')}") unless bad.empty?
    err(w, 'no label') unless a['label']
    err(w, "#{a['id']} needs #{arg}") unless a[arg] || arg == 'variant'
    err(w, "no built-in sample #{a['sample'].inspect}") if arg == 'sample' && !SAMPLES.include?(a['sample'])
    (Array(a['runs_in']) - RUNS_IN).each { |r| err(w, "runs_in #{r} isn't one of #{RUNS_IN.join(', ')}") }
  end
end

CURRICULUM = File.join(ROOT, 'curriculum.yaml')
curriculum = File.exist?(CURRICULUM) ? (load_yaml(CURRICULUM) || {}) : {}
lessons = {}
Dir[File.join(ROOT, '*', '*', 'lesson.md')].sort.each do |lp|
  dir = File.dirname(lp)
  rel = dir.sub("#{ROOT}/", '')
  begin
    fm = front_matter(lp)
  rescue => e
    err("#{rel}/lesson.md", "front matter: #{e.message.lines.first.strip}")
    next
  end
  next err("#{rel}/lesson.md", 'no front matter') unless fm
  bad = fm.keys - FRONT_KEYS
  err("#{rel}/lesson.md", "unknown front matter key(s) #{bad.join(', ')}") unless bad.empty?
  mod, slug = rel.split('/')
  want = "#{mod == 'capstones' ? 'cap' : mod}.#{slug}"
  err("#{rel}/lesson.md", "id #{fm['id']} should be #{want}") unless fm['id'] == want
  lessons[fm['id']] = { dir: dir, rel: rel, fm: fm }
  lint_front_matter("#{rel}/lesson.md", dir, fm)

  cp = File.join(dir, 'check.yaml')
  if File.exist?(cp)
    d = load_yaml(cp)
    lint_check_yaml("#{rel}/check.yaml", dir, d) if d
  else
    err(rel, 'no check.yaml')
  end
  sp = File.join(dir, 'script.yaml')
  if File.exist?(sp)
    sd = load_yaml(sp)
    lint_script("#{rel}/script.yaml", sd) if sd.is_a?(Hash)
  else
    err(rel, 'no script.yaml')
  end
  Dir[File.join(dir, '**', '*.json')].each do |j|
    JSON.parse(File.read(j, encoding: 'UTF-8'))
  rescue JSON::ParserError => e
    err(j.sub("#{ROOT}/", ''), "JSON: #{e.message[0, 100]}")
  end
end

lessons.each_value do |l|
  Array(l[:fm]['requires']).each { |r| err("#{l[:rel]}/lesson.md", "requires unknown lesson #{r}") unless lessons[r] }
  if (from = l[:fm]['spec_from']) && !lessons[from]
    err("#{l[:rel]}/lesson.md", "spec_from unknown lesson #{from}")
  end
  d = File.exist?(File.join(l[:dir], 'check.yaml')) && load_yaml(File.join(l[:dir], 'check.yaml'))
  if d.is_a?(Hash) && (from = d['checks_from'])
    from = from['lesson'] if from.is_a?(Hash)
    err("#{l[:rel]}/check.yaml", "checks_from unknown lesson #{from}") unless lessons[from]
  end
end

Dir[File.join(ROOT, '*', 'module.md')].sort.each do |m|
  fm = front_matter(m) or next
  Array(fm['lessons']).each do |s|
    err(m.sub("#{ROOT}/", ''), "lesson #{s} has no folder") unless File.exist?(File.join(File.dirname(m), s.to_s, 'lesson.md'))
  end
end

err('curriculum.yaml', 'missing') if lessons.any? && !File.exist?(CURRICULUM)
cur_ids = curriculum.to_s.scan(/\b(?:m\d+|a\d+|cap)\.[a-z0-9-]+\b/).uniq
cur_ids.each { |id| err('curriculum.yaml', "unknown lesson #{id}") unless lessons[id] }

puts "#{lessons.size} lessons, #{$errors.size} errors, #{$warnings.size} warnings"
if INV
  st = $handle_stats
  puts "handles (#{File.basename(INV_FILE)}): #{st[:opens]} opens (#{st[:off_ribbon]} not on the ribbon), " \
       "#{st[:fields]} dialog fields (#{st[:unknown_fields]} unknown), #{st[:targets]} targets (#{st[:unknown]} unknown)"
else
  puts "handles: no inventory in #{HANDLES}, script targets not checked (tools/handle-inventory.mjs makes one)"
end
$errors.each { |e| puts "error   #{e}" }
$warnings.each { |w| puts "warning #{w}" } if ENV['WARNINGS'] || $errors.empty?
exit($errors.empty? ? 0 : 1)
