# Turns the city's ALL-CAPS place names into readable ones (shared by build_near.py and fetch_buildings.py)
import re
ACR={'PS','IS','JHS','MS','HS','NYC','NYPD','FDNY','MTA','UN','US','USA','CUNY','SUNY','NYU','YMCA','YWCA','AMC','CVS','AME','NY','II','III','IV','JFK','LIRR','NJ','BMCC','LIU','HSS','NYPL','BAM','PAL','LGBT','AT&T','CBS','NBC','ABC','HBO','IBM','UBS','JP','FIT','SVA','KIPP','DOE','TV','EMS','DMV','IRS','FBI','VA','HQ','NYCHA','SAG','UFT','SUNY','NY1','CCNY','BMW','LIM','PACE'}
def tc(n):
    n=re.sub(r'\s+',' ',n.strip())
    out=[]
    for w in n.split(' '):
        if w in ACR or re.fullmatch(r'\d+(ST|ND|RD|TH)?',w): out.append(w.lower() if re.fullmatch(r'\d+(ST|ND|RD|TH)',w) else w)
        elif w=='MOMA': out.append('MoMA')
        elif w in('AND','OF','THE','AT','FOR','IN','ON','&') and out: out.append(w.lower() if w!='&' else '&')
        else: out.append('-'.join(p[:1]+p[1:].lower() for p in w.split('-')))
    s=' '.join(out)
    s=re.sub(r"\bSt\b(?= [A-Z][a-z]+ (Church|Rectory|School|Academy|Hospital|Parish|Cathedral))","St.",s)
    s=re.sub(r"\b(Mcd|Mc)([a-z])",lambda m:m.group(1)[:2].capitalize()+m.group(2).upper(),s)
    return s
